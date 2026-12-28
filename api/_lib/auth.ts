import crypto from 'crypto';

export const SESSION_COOKIE_NAME = 'sike_session';
export const SESSION_TTL_SECONDS = 365 * 24 * 60 * 60; // 365 days persistent session

const FALLBACK_SIGNING_KEY = crypto.randomBytes(32).toString('hex');

export interface SessionPayload {
  uid: string;
  displayName: string;
  method: 'credentials';
  exp: number;
}

export interface AuthRequestLike {
  method?: string;
  headers: Record<string, string | string[] | undefined>;
  body?: unknown;
  ip?: string;
  socket?: { remoteAddress?: string | undefined };
}

export interface AuthResponseLike {
  setHeader(name: string, value: string | string[]): unknown;
  statusCode?: number;
  status?: (code: number) => AuthResponseLike;
  json?: (body: unknown) => unknown;
  end?: (data?: string) => unknown;
}

// Lightweight in-memory rate limiter for login attempts
const loginAttempts = new Map<string, { count: number; resetAt: number }>();
const LOGIN_RATE_WINDOW_MS = 5 * 60 * 1000;
const LOGIN_RATE_MAX = 15;

export function isRateLimited(ip: string): boolean {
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

function getHeader(
  headers: Record<string, string | string[] | undefined>,
  name: string
): string | undefined {
  const direct = headers[name];
  if (typeof direct === 'string') return direct;
  if (Array.isArray(direct)) return direct[0];
  const lower = headers[name.toLowerCase()];
  if (typeof lower === 'string') return lower;
  if (Array.isArray(lower)) return lower[0];
  return undefined;
}

function getConfiguredCredentials(): { user: string; pass: string } | null {
  const user = (process.env.SIKE_USER_NAME || '').trim();
  const pass = process.env.SIKE_PASSWORD || '';
  if (!user || !pass) return null;
  return { user, pass };
}

function getSigningKey(): string {
  const creds = getConfiguredCredentials();
  if (!creds) return FALLBACK_SIGNING_KEY;
  // Keeps 365-day cookies valid across restarts and serverless cold starts without extra env vars;
  // rotating SIKE_PASSWORD automatically invalidates previous sessions.
  return `${creds.user}\u0000${creds.pass}`;
}

export function constantTimeEquals(a: string, b: string): boolean {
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
 * Verifies incoming username and password strictly against server environment
 * variables matching .env.example (SIKE_USER_NAME and SIKE_PASSWORD).
 */
export function verifyUserCredentials(username: string, password: string): boolean {
  const creds = getConfiguredCredentials();
  if (!creds) return false;
  const userOk = constantTimeEquals(username, creds.user);
  const passOk = constantTimeEquals(password, creds.pass);
  return userOk && passOk;
}

export function signSession(payload: SessionPayload): string {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSigningKey())
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string | undefined): SessionPayload | null {
  if (!token || !token.includes('.')) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', getSigningKey())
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

export function parseCookies(cookieHeader: string | undefined): Record<string, string> {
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

export function setSessionCookie(res: AuthResponseLike, token: string): void {
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; Max-Age=${SESSION_TTL_SECONDS}; HttpOnly; Secure; SameSite=None; Partitioned`
  );
}

export function clearSessionCookie(res: AuthResponseLike): void {
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE_NAME}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=None; Partitioned`
  );
}

export function isTrustedOriginRequest(req: AuthRequestLike): boolean {
  const customHeader = getHeader(req.headers, 'x-requested-with');
  if (customHeader === 'sike-client') return true;

  const origin = getHeader(req.headers, 'origin');
  if (!origin) return false;
  const hostHeader = getHeader(req.headers, 'x-forwarded-host') || getHeader(req.headers, 'host') || '';
  const expectedHost = hostHeader.split(',')[0].trim();
  if (!expectedHost) return false;
  try {
    return new URL(origin).host === expectedHost;
  } catch {
    return false;
  }
}

export function buildUserResponse(payload: SessionPayload) {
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

export function sendJson(res: AuthResponseLike, statusCode: number, body: unknown): void {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  if (typeof res.status === 'function') {
    const statusRes = res.status(statusCode);
    if (typeof statusRes.json === 'function') {
      statusRes.json(body);
      return;
    }
  }
  res.statusCode = statusCode;
  if (typeof res.end === 'function') {
    res.end(JSON.stringify(body));
  }
}

export function getClientIp(req: AuthRequestLike): string {
  const forwarded = getHeader(req.headers, 'x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim();
  return req.ip || req.socket?.remoteAddress || 'unknown';
}

export function createUserSession(username: string): { token: string; payload: SessionPayload } {
  const payload: SessionPayload = {
    uid: `user_${Buffer.from(username, 'utf8').toString('hex').slice(0, 12)}`,
    displayName: username.slice(0, 64),
    method: 'credentials',
    exp: Date.now() + SESSION_TTL_SECONDS * 1000,
  };
  return { token: signSession(payload), payload };
}

export function handleSessionRequest(req: AuthRequestLike, res: AuthResponseLike): void {
  if (req.method && req.method !== 'GET') {
    sendJson(res, 405, { authenticated: false });
    return;
  }

  const cookies = parseCookies(getHeader(req.headers, 'cookie'));
  const session = verifySessionToken(cookies[SESSION_COOKIE_NAME]);
  if (session) {
    sendJson(res, 200, {
      authenticated: true,
      method: session.method,
      user: buildUserResponse(session),
    });
    return;
  }

  sendJson(res, 200, {
    authenticated: false,
    method: null,
    user: null,
  });
}

export function handleLoginRequest(
  req: AuthRequestLike,
  res: AuthResponseLike,
  parsedBody?: unknown
): void {
  if (req.method && req.method !== 'POST') {
    sendJson(res, 405, { authenticated: false });
    return;
  }

  if (!isTrustedOriginRequest(req)) {
    sendJson(res, 403, { authenticated: false });
    return;
  }

  if (isRateLimited(getClientIp(req))) {
    sendJson(res, 429, { authenticated: false });
    return;
  }

  let body: unknown = parsedBody ?? req.body;
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body);
    } catch {
      body = undefined;
    }
  }

  const record = body as { username?: unknown; password?: unknown } | undefined;
  const username = typeof record?.username === 'string' ? record.username.trim() : '';
  const password = typeof record?.password === 'string' ? record.password : '';

  if (!username || !password || username.length > 128 || password.length > 128) {
    sendJson(res, 401, { authenticated: false });
    return;
  }

  if (!verifyUserCredentials(username, password)) {
    sendJson(res, 401, { authenticated: false });
    return;
  }

  const { token, payload } = createUserSession(username);
  setSessionCookie(res, token);

  sendJson(res, 200, {
    authenticated: true,
    method: 'credentials',
    user: buildUserResponse(payload),
  });
}

export function handleLogoutRequest(req: AuthRequestLike, res: AuthResponseLike): void {
  if (req.method && req.method !== 'POST') {
    sendJson(res, 405, { ok: false });
    return;
  }

  if (!isTrustedOriginRequest(req)) {
    sendJson(res, 403, { ok: false });
    return;
  }

  clearSessionCookie(res);
  sendJson(res, 200, { ok: true });
}
