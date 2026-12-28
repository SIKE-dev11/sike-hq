import 'dotenv/config';
import crypto from 'crypto';
import express, { type Request, type Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const SESSION_COOKIE_NAME = 'sike_session';
const SESSION_TTL_SECONDS = 365 * 24 * 60 * 60; // 365 days persistent session

// In-memory CSPRNG signing key (no extra environment variable required)
const SESSION_SIGNING_KEY = crypto.randomBytes(32).toString('hex');

interface SessionPayload {
  uid: string;
  displayName: string;
  method: 'credentials';
  exp: number;
}

// Lightweight in-memory rate limiter for login attempts
const loginAttempts = new Map<string, { count: number; resetAt: number }>();
const LOGIN_RATE_WINDOW_MS = 5 * 60 * 1000;
const LOGIN_RATE_MAX = 15;

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const entry = loginAttempts.get(ip);
  if (!entry || entry.resetAt <= now) {
    loginAttempts.set(ip, { count: 1, resetAt: now + LOGIN_RATE_WINDOW_MS });
    if (loginAttempts.size > 500) {
      for (const [k, v] of loginAttempts.entries()) {
        if (v.resetAt <= now) loginAttempts.delete(k);
      }
    }
    return false;
  }
  entry.count += 1;
  return entry.count > LOGIN_RATE_MAX;
}

function constantTimeEquals(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  const maxLen = Math.max(bufA.length, bufB.length);
  if (maxLen === 0) return false;
  let diff = bufA.length ^ bufB.length;
  for (let i = 0; i < maxLen; i += 1) {
    diff |= (bufA[i] ?? 0) ^ (bufB[i] ?? 0);
  }
  return diff === 0;
}

/**
 * Verifies username and password strictly against SIKE_USER_NAME and SIKE_PASSWORD.
 */
function verifyUserCredentials(username: string, password: string): boolean {
  const configuredUser = (process.env.SIKE_USER_NAME || '').trim();
  const configuredPassword = process.env.SIKE_PASSWORD || '';
  if (!configuredUser || !configuredPassword) return false;

  const userOk = constantTimeEquals(username, configuredUser);
  const passOk = constantTimeEquals(password, configuredPassword);
  return userOk && passOk;
}

function signSession(payload: SessionPayload): string {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SIGNING_KEY)
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

function verifySessionToken(token: string | undefined): SessionPayload | null {
  if (!token || !token.includes('.')) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', SESSION_SIGNING_KEY)
    .update(encoded)
    .digest('base64url');
  if (!constantTimeEquals(sig, expectedSig)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SessionPayload;
    if (
      !parsed ||
      typeof parsed.uid !== 'string' ||
      typeof parsed.displayName !== 'string' ||
      parsed.method !== 'credentials' ||
      typeof parsed.exp !== 'number' ||
      parsed.exp <= Date.now()
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(';')) {
    const eqIdx = part.indexOf('=');
    if (eqIdx === -1) continue;
    const key = part.slice(0, eqIdx).trim();
    const val = part.slice(eqIdx + 1).trim();
    if (key) {
      try {
        out[key] = decodeURIComponent(val);
      } catch {
        out[key] = val;
      }
    }
  }
  return out;
}

function setSessionCookie(res: Response, token: string): void {
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; Max-Age=${SESSION_TTL_SECONDS}; HttpOnly; Secure; SameSite=None; Partitioned`
  );
}

function clearSessionCookie(res: Response): void {
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE_NAME}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=None; Partitioned`
  );
}

function isTrustedOriginRequest(req: Request): boolean {
  const customHeader = req.headers['x-requested-with'];
  if (customHeader === 'sike-client') return true;

  const origin = req.headers.origin;
  if (!origin || typeof origin !== 'string') return false;
  const expectedHost = String(req.headers['x-forwarded-host'] || req.headers.host || '')
    .split(',')[0]
    .trim();
  if (!expectedHost) return false;
  try {
    return new URL(origin).host === expectedHost;
  } catch {
    return false;
  }
}

function buildUserResponse(payload: SessionPayload) {
  return {
    id: payload.uid,
    email: null,
    displayName: payload.displayName,
    photoURL: null,
    emailVerified: false,
    provider: payload.method,
    providerLabel: 'Verified Account',
    sessionExpiresAt: payload.exp,
  };
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(express.json({ limit: '16kb' }));

  app.get('/api/auth/session', (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');

    const cookies = parseCookies(req.headers.cookie);
    const session = verifySessionToken(cookies[SESSION_COOKIE_NAME]);
    if (session) {
      return res.json({
        authenticated: true,
        method: session.method,
        user: buildUserResponse(session),
      });
    }

    return res.json({
      authenticated: false,
      method: null,
      user: null,
    });
  });

  app.post('/api/auth/login', (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');

    if (!isTrustedOriginRequest(req)) {
      return res.status(403).json({ authenticated: false });
    }

    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    if (isRateLimited(clientIp)) {
      return res.status(429).json({ authenticated: false });
    }

    const body = req.body as { username?: unknown; password?: unknown } | undefined;
    const username = typeof body?.username === 'string' ? body.username.trim() : '';
    const password = typeof body?.password === 'string' ? body.password : '';

    if (!username || !password || username.length > 128 || password.length > 128) {
      return res.status(401).json({ authenticated: false });
    }

    if (!verifyUserCredentials(username, password)) {
      return res.status(401).json({ authenticated: false });
    }

    const payload: SessionPayload = {
      uid: `user_${Buffer.from(username, 'utf8').toString('hex').slice(0, 12)}`,
      displayName: username.slice(0, 64),
      method: 'credentials',
      exp: Date.now() + SESSION_TTL_SECONDS * 1000,
    };

    const token = signSession(payload);
    setSessionCookie(res, token);

    return res.json({
      authenticated: true,
      method: 'credentials',
      user: buildUserResponse(payload),
    });
  });

  app.post('/api/auth/logout', (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    if (!isTrustedOriginRequest(req)) {
      return res.status(403).json({ ok: false });
    }
    clearSessionCookie(res);
    return res.json({ ok: true });
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.use((_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SIKE server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
