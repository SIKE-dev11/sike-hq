import crypto from 'crypto';
import { getDatabaseAdapter } from './db/index.ts';

export type ActivityType =
  | 'task'
  | 'review'
  | 'coordination'
  | 'communication'
  | 'system'
  | 'settings'
  | 'backup'
  | 'migration'
  | 'security';

export interface ActivityEntryInput {
  employeeCode?: string;
  action: string;
  detail: string;
  type: ActivityType;
  actor: string;
}

const SENSITIVE_KEY_PATTERN = /(password|passcode|token|cookie|secret|apikey|api_key|authorization)/i;

export function redactSensitiveData(value: unknown, depth = 0): unknown {
  if (depth > 5) return '[truncated]';
  if (value === null || value === undefined) return value;
  if (typeof value !== 'object') return value;
  if (Array.isArray(value)) {
    return value.slice(0, 50).map((item) => redactSensitiveData(item, depth + 1));
  }
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    out[k] = SENSITIVE_KEY_PATTERN.test(k) ? '[REDACTED]' : redactSensitiveData(v, depth + 1);
  }
  return out;
}

export function logServerEvent(
  level: 'info' | 'warn' | 'error',
  event: string,
  meta?: Record<string, unknown>
): void {
  const payload = {
    ts: new Date().toISOString(),
    level,
    event,
    ...(meta ? { meta: redactSensitiveData(meta) } : {}),
  };
  const line = JSON.stringify(payload);
  if (level === 'error') console.error(line);
  else if (level === 'warn') console.warn(line);
  else console.log(line);
}

export async function recordActivity(input: ActivityEntryInput) {
  const db = getDatabaseAdapter();
  const id = `act_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
  return db.put('activities', id, {
    employeeCode: input.employeeCode || 'E01',
    action: input.action.slice(0, 160),
    detail: input.detail.slice(0, 1000),
    type: input.type,
    actor: input.actor.slice(0, 80),
  });
}
