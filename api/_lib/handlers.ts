import crypto from 'crypto';
import {
  createBackupSnapshot,
  listBackups,
  restoreBackupSnapshot,
  saveBackupToStorage,
} from './backup.ts';
import { ensureBackendInitialized, getLastInitError } from './bootstrap.ts';
import { getDatabaseAdapter } from './db/index.ts';
import { ApiError } from './errors.ts';
import { logServerEvent, recordActivity, type ActivityType } from './logger.ts';
import {
  BASELINE_MIGRATIONS,
  DEFAULT_SETTINGS_DOC_ID,
  listAppliedMigrations,
  runMigrations,
} from './migrations/index.ts';
import {
  assertAllowedMethod,
  assertTrustedMutation,
  getQueryParams,
  parseLimit,
  readJsonBody,
  requireAuth,
  sanitizeDeepObject,
  sendError,
  sendOk,
  validateEmployeeCode,
  validateEnum,
  validateId,
  validateString,
  type BackendRequestLike,
  type BackendResponseLike,
} from './security.ts';
import { detectRuntimePlatform } from './platforms/runtime.ts';
import { getStorageAdapter } from './storage/index.ts';

const TASK_PRIORITIES = ['Low', 'Medium', 'High', 'Critical'] as const;
const TASK_STATUSES = [
  'Pending',
  'Active',
  'Awaiting Review',
  'Completed',
  'Blocked',
] as const;
const APPROVAL_STATUSES = ['Pending', 'Approved', 'Rejected', 'Revision Requested'] as const;
const ACTIVITY_TYPES: readonly ActivityType[] = [
  'task',
  'review',
  'coordination',
  'communication',
  'system',
  'settings',
  'backup',
  'migration',
  'security',
];
const LAYOUT_PRESETS = ['full', 'minimal', 'immersive', 'custom'] as const;
const ALLOWED_SETTINGS_KEYS = new Set([
  'preset',
  'reducedMotion',
  'sidebarCollapsed',
  'compactDensity',
  'demoPaused',
  'panels',
  'accentTheme',
]);

const PROCESS_STARTED_AT = Date.now();

async function withSafeHandler(
  res: BackendResponseLike,
  label: string,
  fn: () => Promise<void>
): Promise<void> {
  try {
    await fn();
  } catch (err) {
    if (!(err instanceof ApiError)) {
      logServerEvent('error', `api.${label}.error`, {
        message: err instanceof Error ? err.message : 'Unknown error',
      });
    }
    sendError(res, err);
  }
}

export async function handleHealthRequest(
  req: BackendRequestLike,
  res: BackendResponseLike
): Promise<void> {
  await withSafeHandler(res, 'health', async () => {
    if (!assertAllowedMethod(req, res, ['GET'])) return;

    await ensureBackendInitialized();

    let dbHealth = { ok: false, provider: 'unknown', latencyMs: 0 };
    try {
      dbHealth = await getDatabaseAdapter().healthCheck();
    } catch {
      dbHealth = { ok: false, provider: 'unavailable', latencyMs: 0 };
    }

    let storageHealth = { ok: false, provider: 'unknown', latencyMs: 0 };
    try {
      storageHealth = await getStorageAdapter().healthCheck();
    } catch {
      storageHealth = { ok: false, provider: 'unavailable', latencyMs: 0 };
    }

    let migrationsOk = false;
    let appliedCount = 0;
    try {
      if (dbHealth.ok) {
        const applied = await listAppliedMigrations(getDatabaseAdapter());
        appliedCount = applied.length;
        migrationsOk = appliedCount >= BASELINE_MIGRATIONS.length && !getLastInitError();
      }
    } catch {
      migrationsOk = false;
    }

    const healthy = dbHealth.ok && storageHealth.ok && migrationsOk;
    const runtime = detectRuntimePlatform();
    sendOk(res, healthy ? 200 : 503, {
      status: healthy ? 'ok' : 'degraded',
      timestamp: new Date().toISOString(),
      uptimeSeconds: Math.floor((Date.now() - PROCESS_STARTED_AT) / 1000),
      runtime: runtime.platform,
      checks: {
        database: dbHealth,
        storage: storageHealth,
        migrations: {
          ok: migrationsOk,
          applied: appliedCount,
          expected: BASELINE_MIGRATIONS.length,
        },
      },
    });
  });
}

export async function handleSettingsRequest(
  req: BackendRequestLike,
  res: BackendResponseLike
): Promise<void> {
  await withSafeHandler(res, 'settings', async () => {
    const method = assertAllowedMethod(req, res, ['GET', 'PUT', 'PATCH']);
    if (!method) return;

    const session = requireAuth(req, res);
    if (!session) return;

    await ensureBackendInitialized();
    const db = getDatabaseAdapter();

    if (method === 'GET') {
      const current = await db.get('settings', DEFAULT_SETTINGS_DOC_ID);
      sendOk(res, 200, { settings: current ?? { id: DEFAULT_SETTINGS_DOC_ID } });
      return;
    }

    if (!assertTrustedMutation(req, res)) return;
    const body = await readJsonBody(req, 64 * 1024);
    const updates: Record<string, unknown> = {};

    for (const [key, value] of Object.entries(body)) {
      if (!ALLOWED_SETTINGS_KEYS.has(key)) {
        throw new ApiError(400, 'VALIDATION_ERROR', `Unsupported setting key "${key}".`);
      }
      if (key === 'preset') {
        updates.preset = validateEnum(value, 'preset', LAYOUT_PRESETS);
      } else if (
        key === 'reducedMotion' ||
        key === 'sidebarCollapsed' ||
        key === 'compactDensity' ||
        key === 'demoPaused'
      ) {
        if (typeof value !== 'boolean') {
          throw new ApiError(400, 'VALIDATION_ERROR', `${key} must be a boolean.`);
        }
        updates[key] = value;
      } else if (key === 'accentTheme') {
        updates.accentTheme = validateString(value, 'accentTheme', { min: 1, max: 32 });
      } else if (key === 'panels') {
        if (value !== null && !Array.isArray(value)) {
          throw new ApiError(400, 'VALIDATION_ERROR', 'panels must be an array or null.');
        }
        updates.panels = value === null ? null : sanitizeDeepObject(value, 4);
      }
    }

    const existing = await db.get('settings', DEFAULT_SETTINGS_DOC_ID);
    const saved = existing
      ? await db.patch('settings', DEFAULT_SETTINGS_DOC_ID, updates)
      : await db.put('settings', DEFAULT_SETTINGS_DOC_ID, updates);

    await recordActivity({
      employeeCode: 'E01',
      action: 'Workspace settings updated',
      detail: `Updated keys: ${Object.keys(updates).join(', ') || 'none'}.`,
      type: 'settings',
      actor: session.displayName,
    });

    sendOk(res, 200, { settings: saved });
  });
}

export async function handleActivityRequest(
  req: BackendRequestLike,
  res: BackendResponseLike
): Promise<void> {
  await withSafeHandler(res, 'activity', async () => {
    const method = assertAllowedMethod(req, res, ['GET', 'POST']);
    if (!method) return;

    const session = requireAuth(req, res);
    if (!session) return;

    await ensureBackendInitialized();
    const db = getDatabaseAdapter();

    if (method === 'GET') {
      const params = getQueryParams(req);
      const where: Record<string, string> = {};
      if (params.type) {
        const validatedType = validateEnum(params.type, 'type', ACTIVITY_TYPES);
        if (validatedType) where.type = validatedType;
      }
      if (params.employeeCode) {
        const validatedCode = validateEmployeeCode(params.employeeCode, 'employeeCode');
        if (validatedCode) where.employeeCode = validatedCode;
      }
      const limit = parseLimit(params.limit, 50, 200);
      const items = await db.list('activities', {
        where: Object.keys(where).length > 0 ? where : undefined,
        orderBy: 'createdAt',
        order: 'desc',
        limit,
      });
      sendOk(res, 200, { items, count: items.length });
      return;
    }

    if (!assertTrustedMutation(req, res)) return;
    const body = await readJsonBody(req, 16 * 1024);
    const action = validateString(body.action, 'action', { min: 1, max: 160 }) as string;
    const detail = validateString(body.detail, 'detail', { min: 0, max: 1000, optional: true }) ?? '';
    const type = validateEnum(body.type, 'type', ACTIVITY_TYPES) as ActivityType;
    const employeeCode = validateEmployeeCode(body.employeeCode, 'employeeCode', true) ?? 'E01';

    const created = await recordActivity({
      employeeCode,
      action,
      detail,
      type,
      actor: session.displayName,
    });

    sendOk(res, 201, { item: created });
  });
}

export async function handleTasksRequest(
  req: BackendRequestLike,
  res: BackendResponseLike
): Promise<void> {
  await withSafeHandler(res, 'tasks', async () => {
    const method = assertAllowedMethod(req, res, ['GET', 'POST', 'PATCH', 'DELETE']);
    if (!method) return;

    const session = requireAuth(req, res);
    if (!session) return;

    await ensureBackendInitialized();
    const db = getDatabaseAdapter();
    const params = getQueryParams(req);

    if (method === 'GET') {
      if (params.id) {
        const id = validateId(params.id, 'id');
        const task = await db.get('tasks', id);
        if (!task) throw new ApiError(404, 'NOT_FOUND', 'Task not found.');
        sendOk(res, 200, { task });
        return;
      }

      const where: Record<string, string> = {};
      if (params.status) {
        const s = validateEnum(params.status, 'status', TASK_STATUSES);
        if (s) where.status = s;
      }
      if (params.assigneeCode) {
        const c = validateEmployeeCode(params.assigneeCode, 'assigneeCode');
        if (c) where.assigneeCode = c;
      }
      const limit = parseLimit(params.limit, 100, 200);
      const tasks = await db.list('tasks', {
        where: Object.keys(where).length > 0 ? where : undefined,
        orderBy: 'createdAt',
        order: 'desc',
        limit,
      });
      sendOk(res, 200, { tasks, count: tasks.length });
      return;
    }

    if (!assertTrustedMutation(req, res)) return;

    if (method === 'POST') {
      const body = await readJsonBody(req, 32 * 1024);
      const id = body.id !== undefined ? validateId(body.id, 'id') : `task_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
      const title = validateString(body.title, 'title', { min: 1, max: 160 }) as string;
      const description =
        validateString(body.description, 'description', { min: 0, max: 2000, optional: true }) ?? '';
      const assigneeCode =
        validateEmployeeCode(body.assigneeCode, 'assigneeCode', true) ?? 'E01';
      const priority =
        validateEnum(body.priority, 'priority', TASK_PRIORITIES, { optional: true }) ?? 'Medium';
      const status =
        validateEnum(body.status, 'status', TASK_STATUSES, { optional: true }) ?? 'Pending';
      const category =
        validateString(body.category, 'category', { min: 0, max: 64, optional: true }) ?? 'General';
      const dueDate =
        validateString(body.dueDate, 'dueDate', { min: 0, max: 32, optional: true }) ?? '';

      const created = await db.put('tasks', id, {
        title,
        description,
        assigneeCode,
        priority,
        status,
        category,
        dueDate,
        approvalRequired: Boolean(body.approvalRequired),
        createdBy: session.displayName,
      });

      await recordActivity({
        employeeCode: assigneeCode,
        action: `Created task: ${title}`,
        detail: `Task ${id} assigned to ${assigneeCode} (${priority}).`,
        type: 'task',
        actor: session.displayName,
      });

      sendOk(res, 201, { task: created });
      return;
    }

    if (method === 'PATCH') {
      const body = await readJsonBody(req, 32 * 1024);
      const id = validateId(params.id ?? body.id, 'id');
      const patch: Record<string, unknown> = {};

      if (body.title !== undefined) {
        patch.title = validateString(body.title, 'title', { min: 1, max: 160 });
      }
      if (body.description !== undefined) {
        patch.description = validateString(body.description, 'description', { min: 0, max: 2000 });
      }
      if (body.assigneeCode !== undefined) {
        patch.assigneeCode = validateEmployeeCode(body.assigneeCode, 'assigneeCode');
      }
      if (body.priority !== undefined) {
        patch.priority = validateEnum(body.priority, 'priority', TASK_PRIORITIES);
      }
      if (body.status !== undefined) {
        patch.status = validateEnum(body.status, 'status', TASK_STATUSES);
      }
      if (body.category !== undefined) {
        patch.category = validateString(body.category, 'category', { min: 0, max: 64 });
      }
      if (body.dueDate !== undefined) {
        patch.dueDate = validateString(body.dueDate, 'dueDate', { min: 0, max: 32 });
      }
      if (body.approvalRequired !== undefined) {
        if (typeof body.approvalRequired !== 'boolean') {
          throw new ApiError(400, 'VALIDATION_ERROR', 'approvalRequired must be a boolean.');
        }
        patch.approvalRequired = body.approvalRequired;
      }

      if (Object.keys(patch).length === 0) {
        throw new ApiError(400, 'VALIDATION_ERROR', 'No valid task fields provided for update.');
      }

      const updated = await db.patch('tasks', id, patch);
      if (!updated) throw new ApiError(404, 'NOT_FOUND', 'Task not found.');

      await recordActivity({
        employeeCode: typeof updated.assigneeCode === 'string' ? updated.assigneeCode : 'E01',
        action: `Updated task ${id}`,
        detail: `Updated fields: ${Object.keys(patch).join(', ')}.`,
        type: 'task',
        actor: session.displayName,
      });

      sendOk(res, 200, { task: updated });
      return;
    }

    // DELETE
    const id = validateId(params.id, 'id');
    const removed = await db.delete('tasks', id);
    if (!removed) throw new ApiError(404, 'NOT_FOUND', 'Task not found.');

    await recordActivity({
      employeeCode: 'E01',
      action: `Deleted task ${id}`,
      detail: 'Task removed via backend API.',
      type: 'task',
      actor: session.displayName,
    });

    sendOk(res, 200, { deleted: true, id });
  });
}

export async function handleApprovalsRequest(
  req: BackendRequestLike,
  res: BackendResponseLike
): Promise<void> {
  await withSafeHandler(res, 'approvals', async () => {
    const method = assertAllowedMethod(req, res, ['GET', 'POST', 'PATCH']);
    if (!method) return;

    const session = requireAuth(req, res);
    if (!session) return;

    await ensureBackendInitialized();
    const db = getDatabaseAdapter();
    const params = getQueryParams(req);

    if (method === 'GET') {
      const where: Record<string, string> = {};
      if (params.status) {
        const s = validateEnum(params.status, 'status', APPROVAL_STATUSES);
        if (s) where.status = s;
      }
      const limit = parseLimit(params.limit, 100, 200);
      const approvals = await db.list('approvals', {
        where: Object.keys(where).length > 0 ? where : undefined,
        orderBy: 'createdAt',
        order: 'desc',
        limit,
      });
      sendOk(res, 200, { approvals, count: approvals.length });
      return;
    }

    if (!assertTrustedMutation(req, res)) return;

    if (method === 'POST') {
      const body = await readJsonBody(req, 32 * 1024);
      const id =
        body.id !== undefined
          ? validateId(body.id, 'id')
          : `apr_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
      const title = validateString(body.title, 'title', { min: 1, max: 160 }) as string;
      const summary =
        validateString(body.summary, 'summary', { min: 0, max: 1500, optional: true }) ?? '';
      const requestingEmployeeCode =
        validateEmployeeCode(body.requestingEmployeeCode, 'requestingEmployeeCode', true) ?? 'E01';
      const status =
        validateEnum(body.status, 'status', APPROVAL_STATUSES, { optional: true }) ?? 'Pending';

      const created = await db.put('approvals', id, {
        title,
        summary,
        requestingEmployeeCode,
        status,
        createdBy: session.displayName,
      });

      await recordActivity({
        employeeCode: requestingEmployeeCode,
        action: `Approval requested: ${title}`,
        detail: `Approval ${id} created with status ${status}.`,
        type: 'review',
        actor: session.displayName,
      });

      sendOk(res, 201, { approval: created });
      return;
    }

    // PATCH
    const body = await readJsonBody(req, 16 * 1024);
    const id = validateId(params.id ?? body.id, 'id');
    const status = validateEnum(body.status, 'status', APPROVAL_STATUSES) as string;
    const note = validateString(body.note, 'note', { min: 0, max: 500, optional: true });

    const patch: Record<string, unknown> = {
      status,
      decidedBy: session.displayName,
      decidedAt: new Date().toISOString(),
    };
    if (note !== undefined) patch.note = note;

    const updated = await db.patch('approvals', id, patch);
    if (!updated) throw new ApiError(404, 'NOT_FOUND', 'Approval not found.');

    await recordActivity({
      employeeCode:
        typeof updated.requestingEmployeeCode === 'string'
          ? updated.requestingEmployeeCode
          : 'E01',
      action: `Approval ${id} marked ${status}`,
      detail: note || `Decision recorded by ${session.displayName}.`,
      type: 'review',
      actor: session.displayName,
    });

    sendOk(res, 200, { approval: updated });
  });
}

export async function handleMigrationsRequest(
  req: BackendRequestLike,
  res: BackendResponseLike
): Promise<void> {
  await withSafeHandler(res, 'migrations', async () => {
    const method = assertAllowedMethod(req, res, ['GET', 'POST']);
    if (!method) return;

    const session = requireAuth(req, res);
    if (!session) return;

    const db = getDatabaseAdapter();

    if (method === 'GET') {
      await ensureBackendInitialized();
      const applied = await listAppliedMigrations(db);
      sendOk(res, 200, {
        provider: db.provider,
        expected: BASELINE_MIGRATIONS.map((m) => ({ id: m.id, description: m.description })),
        applied,
        pendingCount: Math.max(0, BASELINE_MIGRATIONS.length - applied.length),
      });
      return;
    }

    if (!assertTrustedMutation(req, res)) return;
    const result = await runMigrations(db);

    if (result.applied.length > 0) {
      await recordActivity({
        employeeCode: 'E01',
        action: 'Database migrations executed',
        detail: `Applied: ${result.applied.join(', ')}.`,
        type: 'migration',
        actor: session.displayName,
      });
    }

    sendOk(res, 200, result);
  });
}

export async function handleBackupRequest(
  req: BackendRequestLike,
  res: BackendResponseLike
): Promise<void> {
  await withSafeHandler(res, 'backup', async () => {
    const method = assertAllowedMethod(req, res, ['GET', 'POST']);
    if (!method) return;

    const session = requireAuth(req, res);
    if (!session) return;

    await ensureBackendInitialized();
    const db = getDatabaseAdapter();
    const storage = getStorageAdapter();
    const params = getQueryParams(req);

    if (method === 'GET') {
      if (params.download === 'true') {
        const snapshot = await createBackupSnapshot(db);
        sendOk(res, 200, { snapshot });
        return;
      }

      if (params.id) {
        const id = validateId(params.id, 'id');
        const meta = await db.get('backups', id);
        if (!meta || typeof meta.storageKey !== 'string') {
          throw new ApiError(404, 'NOT_FOUND', 'Backup not found.');
        }
        const stored = await storage.get(meta.storageKey);
        if (!stored) {
          throw new ApiError(404, 'NOT_FOUND', 'Backup file not found in storage.');
        }
        sendOk(res, 200, { snapshot: JSON.parse(stored.content) });
        return;
      }

      const backups = await listBackups(db);
      sendOk(res, 200, {
        storageProvider: storage.provider,
        databaseProvider: db.provider,
        backups,
        count: backups.length,
      });
      return;
    }

    if (!assertTrustedMutation(req, res)) return;
    const body = await readJsonBody(req, 512 * 1024);
    const action = validateEnum(body.action, 'action', ['create', 'restore'] as const, {
      optional: true,
    }) ?? 'create';

    if (action === 'restore') {
      const dryRun = body.dryRun === true;
      let rawSnapshot: unknown = body.snapshot;

      if (!rawSnapshot && typeof body.id === 'string') {
        const id = validateId(body.id, 'id');
        const meta = await db.get('backups', id);
        if (!meta || typeof meta.storageKey !== 'string') {
          throw new ApiError(404, 'NOT_FOUND', 'Backup not found.');
        }
        const stored = await storage.get(meta.storageKey);
        if (!stored) {
          throw new ApiError(404, 'NOT_FOUND', 'Backup object missing in storage.');
        }
        rawSnapshot = JSON.parse(stored.content);
      }

      const result = await restoreBackupSnapshot(rawSnapshot, { dryRun }, db);
      if (!dryRun) {
        await recordActivity({
          employeeCode: 'E01',
          action: `Backup ${result.id} restored`,
          detail: `Restored ${result.recordCount} records.`,
          type: 'backup',
          actor: session.displayName,
        });
      }
      sendOk(res, 200, result);
      return;
    }

    const snapshot = await createBackupSnapshot(db);
    const summary = await saveBackupToStorage(snapshot, db, storage);
    await recordActivity({
      employeeCode: 'E01',
      action: `Backup ${summary.id} created`,
      detail: `Saved ${summary.recordCount} records to ${storage.provider} storage.`,
      type: 'backup',
      actor: session.displayName,
    });

    sendOk(res, 201, {
      backup: summary,
      ...(body.includeData === true ? { snapshot } : {}),
    });
  });
}
