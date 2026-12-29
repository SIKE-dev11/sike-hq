import {
  isTrustedOriginRequest,
  parseCookies,
  sendJson,
  SESSION_COOKIE_NAME,
  verifySessionToken,
  type AuthRequestLike,
  type AuthResponseLike,
  type SessionPayload,
} from './auth.ts';
import { ApiError, toErrorResponse } from './errors.ts';

export interface BackendRequestLike extends AuthRequestLike {
  url?: string;
  query?: Record<string, string | string[] | undefined>;
  on?: (event: string, listener: (...args: unknown[]) => void) => unknown;
}

export interface BackendResponseLike extends AuthResponseLike {}

const SAFE_ID_PATTERN = /^[a-zA-Z0-9_-]{1,128}$/;
const EMPLOYEE_CODE_PATTERN = /^E(?:0[1-9]|1[0-9]|20)$/;
const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export function getHeaderValue(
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

export function applySecurityHeaders(res: BackendResponseLike): void {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('Cache-Control', 'no-store');
}

export function sendError(res: BackendResponseLike, err: unknown): void {
  applySecurityHeaders(res);
  const { status, body } = toErrorResponse(err);
  sendJson(res, status, body);
}

export function sendOk(res: BackendResponseLike, statusCode: number, body: unknown): void {
  applySecurityHeaders(res);
  sendJson(res, statusCode, body);
}

export function getQueryParams(req: BackendRequestLike): Record<string, string> {
  const out: Record<string, string> = {};
  if (req.query && typeof req.query === 'object') {
    for (const [key, value] of Object.entries(req.query)) {
      if (FORBIDDEN_KEYS.has(key)) continue;
      if (typeof value === 'string') out[key] = value;
      else if (Array.isArray(value) && typeof value[0] === 'string') out[key] = value[0];
    }
    return out;
  }

  if (typeof req.url === 'string' && req.url.includes('?')) {
    try {
      const parsed = new URL(req.url, 'http://localhost');
      parsed.searchParams.forEach((value, key) => {
        if (!FORBIDDEN_KEYS.has(key) && !(key in out)) {
          out[key] = value;
        }
      });
    } catch {
      return out;
    }
  }
  return out;
}

export function requireAuth(req: BackendRequestLike, res: BackendResponseLike): SessionPayload | null {
  const cookies = parseCookies(getHeaderValue(req.headers, 'cookie'));
  const session = verifySessionToken(cookies[SESSION_COOKIE_NAME]);
  if (!session) {
    sendError(res, new ApiError(401, 'UNAUTHORIZED', 'Authentication required.'));
    return null;
  }
  return session;
}

export function assertTrustedMutation(req: BackendRequestLike, res: BackendResponseLike): boolean {
  if (!isTrustedOriginRequest(req)) {
    sendError(res, new ApiError(403, 'FORBIDDEN', 'Untrusted request origin.'));
    return false;
  }
  return true;
}

export function assertAllowedMethod(
  req: BackendRequestLike,
  res: BackendResponseLike,
  allowed: readonly string[]
): string | null {
  const method = (req.method || 'GET').toUpperCase();
  if (!allowed.includes(method)) {
    res.setHeader('Allow', allowed.join(', '));
    sendError(res, new ApiError(405, 'METHOD_NOT_ALLOWED', `Method ${method} is not allowed.`));
    return null;
  }
  return method;
}

export function assertPlainObject(value: unknown, label = 'body'): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new ApiError(400, 'VALIDATION_ERROR', `Expected ${label} to be a JSON object.`);
  }
  const proto = Object.getPrototypeOf(value);
  if (proto !== Object.prototype && proto !== null) {
    throw new ApiError(400, 'VALIDATION_ERROR', `Expected ${label} to be a plain object.`);
  }
  const record = value as Record<string, unknown>;
  for (const key of Object.keys(record)) {
    if (FORBIDDEN_KEYS.has(key)) {
      throw new ApiError(400, 'VALIDATION_ERROR', `Invalid property name in ${label}.`);
    }
  }
  return record;
}

export function sanitizeDeepObject(value: unknown, maxDepth = 6, depth = 0): unknown {
  if (depth > maxDepth) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Nested object exceeds maximum depth.');
  }
  if (value === null || typeof value === 'boolean' || typeof value === 'string') {
    return value;
  }
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) {
      throw new ApiError(400, 'VALIDATION_ERROR', 'Numeric values must be finite.');
    }
    return value;
  }
  if (Array.isArray(value)) {
    if (value.length > 200) {
      throw new ApiError(400, 'VALIDATION_ERROR', 'Array exceeds maximum allowed length.');
    }
    return value.map((item) => sanitizeDeepObject(item, maxDepth, depth + 1));
  }
  if (typeof value === 'object') {
    const obj = assertPlainObject(value, 'object');
    const clean: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(obj)) {
      if (FORBIDDEN_KEYS.has(k) || k.length > 128) continue;
      clean[k] = sanitizeDeepObject(v, maxDepth, depth + 1);
    }
    return clean;
  }
  throw new ApiError(400, 'VALIDATION_ERROR', 'Unsupported value type in JSON payload.');
}

export async function readJsonBody(
  req: BackendRequestLike,
  maxBytes = 64 * 1024
): Promise<Record<string, unknown>> {
  if (req.body !== undefined) {
    if (typeof req.body === 'string') {
      if (Buffer.byteLength(req.body, 'utf8') > maxBytes) {
        throw new ApiError(413, 'PAYLOAD_TOO_LARGE', 'Request payload exceeds allowed size.');
      }
      try {
        return assertPlainObject(JSON.parse(req.body));
      } catch (err) {
        if (err instanceof ApiError) throw err;
        throw new ApiError(400, 'BAD_REQUEST', 'Invalid JSON request body.');
      }
    }
    return assertPlainObject(req.body);
  }

  if (typeof req.on !== 'function') {
    throw new ApiError(400, 'BAD_REQUEST', 'Missing JSON request body.');
  }

  const raw = await new Promise<string>((resolve, reject) => {
    const chunks: Buffer[] = [];
    let totalBytes = 0;
    let settled = false;

    req.on?.('data', (chunk: unknown) => {
      if (settled) return;
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk), 'utf8');
      totalBytes += buf.length;
      if (totalBytes > maxBytes) {
        settled = true;
        reject(new ApiError(413, 'PAYLOAD_TOO_LARGE', 'Request payload exceeds allowed size.'));
        return;
      }
      chunks.push(buf);
    });

    req.on?.('end', () => {
      if (settled) return;
      settled = true;
      resolve(Buffer.concat(chunks).toString('utf8'));
    });

    req.on?.('error', () => {
      if (settled) return;
      settled = true;
      reject(new ApiError(400, 'BAD_REQUEST', 'Unable to read request body.'));
    });
  });

  if (!raw.trim()) {
    return {};
  }

  try {
    return assertPlainObject(JSON.parse(raw));
  } catch (err) {
    if (err instanceof ApiError) throw err;
    throw new ApiError(400, 'BAD_REQUEST', 'Invalid JSON request body.');
  }
}

export function validateId(value: unknown, fieldName = 'id'): string {
  if (typeof value !== 'string' || !SAFE_ID_PATTERN.test(value)) {
    throw new ApiError(
      400,
      'VALIDATION_ERROR',
      `Invalid ${fieldName}: use 1-128 alphanumeric, underscore, or hyphen characters.`
    );
  }
  return value;
}

export function validateString(
  value: unknown,
  fieldName: string,
  options: { min?: number; max: number; trim?: boolean; optional?: boolean }
): string | undefined {
  if (value === undefined || value === null) {
    if (options.optional) return undefined;
    throw new ApiError(400, 'VALIDATION_ERROR', `${fieldName} is required.`);
  }
  if (typeof value !== 'string') {
    throw new ApiError(400, 'VALIDATION_ERROR', `${fieldName} must be a string.`);
  }
  const normalized = options.trim === false ? value : value.trim();
  const min = options.min ?? 0;
  if (normalized.length < min || normalized.length > options.max) {
    throw new ApiError(
      400,
      'VALIDATION_ERROR',
      `${fieldName} must be between ${min} and ${options.max} characters.`
    );
  }
  return normalized;
}

export function validateEnum<T extends string>(
  value: unknown,
  fieldName: string,
  allowed: readonly T[],
  options?: { optional?: boolean }
): T | undefined {
  if (value === undefined || value === null) {
    if (options?.optional) return undefined;
    throw new ApiError(400, 'VALIDATION_ERROR', `${fieldName} is required.`);
  }
  if (typeof value !== 'string' || !allowed.includes(value as T)) {
    throw new ApiError(
      400,
      'VALIDATION_ERROR',
      `${fieldName} must be one of: ${allowed.join(', ')}.`
    );
  }
  return value as T;
}

export function validateEmployeeCode(
  value: unknown,
  fieldName = 'employeeCode',
  optional = false
): string | undefined {
  if (value === undefined || value === null) {
    if (optional) return undefined;
    throw new ApiError(400, 'VALIDATION_ERROR', `${fieldName} is required.`);
  }
  if (typeof value !== 'string' || !EMPLOYEE_CODE_PATTERN.test(value)) {
    throw new ApiError(
      400,
      'VALIDATION_ERROR',
      `${fieldName} must be an employee code between E01 and E20.`
    );
  }
  return value;
}

export function parseLimit(raw: string | undefined, fallback = 50, max = 200): number {
  if (!raw) return fallback;
  const num = Number.parseInt(raw, 10);
  if (!Number.isFinite(num) || num < 1) return fallback;
  return Math.min(num, max);
}
