import { constantTimeEquals } from './auth.ts';
import {
  createBackupSnapshot,
  saveBackupToStorage,
} from './backup.ts';
import { ensureBackendInitialized } from './bootstrap.ts';
import { getDatabaseAdapter } from './db/index.ts';
import { ApiError } from './errors.ts';
import { logServerEvent, recordActivity } from './logger.ts';
import {
  DIRECT_UPLOAD_MAX_BYTES,
  validateMediaUpload,
} from './media.ts';
import {
  assertAllowedMethod,
  assertTrustedMutation,
  getHeaderValue,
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
import { getStorageAdapter } from './storage/index.ts';

const MEDIA_CATEGORIES = ['video', 'image', 'audio', 'document'] as const;
const EMPLOYEE_STATUS_LABELS = ['Available', 'Active', 'Paused', 'Awaiting Review', 'Offline'] as const;

async function withSafe(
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

/**
 * Persistent employee configuration overrides (E01–E20).
 * Keeps frontend visual registry untouched while persisting operational settings in the database.
 */
export async function handleEmployeesRequest(
  req: BackendRequestLike,
  res: BackendResponseLike
): Promise<void> {
  await withSafe(res, 'employees', async () => {
    const method = assertAllowedMethod(req, res, ['GET', 'PUT', 'PATCH', 'DELETE']);
    if (!method) return;

    const session = requireAuth(req, res);
    if (!session) return;

    await ensureBackendInitialized();
    const db = getDatabaseAdapter();
    const params = getQueryParams(req);

    if (method === 'GET') {
      if (params.code) {
        const code = validateEmployeeCode(params.code, 'code') as string;
        const employee = await db.get('employees', code);
        if (!employee) throw new ApiError(404, 'NOT_FOUND', 'Employee configuration not found.');
        sendOk(res, 200, { employee });
        return;
      }
      const employees = await db.list('employees', {
        orderBy: 'updatedAt',
        order: 'desc',
        limit: 50,
      });
      sendOk(res, 200, { employees, count: employees.length });
      return;
    }

    if (!assertTrustedMutation(req, res)) return;

    if (method === 'DELETE') {
      const code = validateEmployeeCode(params.code, 'code') as string;
      const deleted = await db.delete('employees', code);
      if (!deleted) throw new ApiError(404, 'NOT_FOUND', 'Employee configuration not found.');
      await recordActivity({
        employeeCode: code,
        action: `Reset employee configuration for ${code}`,
        detail: 'Persisted configuration override deleted.',
        type: 'settings',
        actor: session.displayName,
      });
      sendOk(res, 200, { deleted: true, code });
      return;
    }

    const body = await readJsonBody(req, 32 * 1024);
    const code = validateEmployeeCode(params.code ?? body.employeeCode, 'employeeCode') as string;
    const config: Record<string, unknown> = { employeeCode: code };

    if (body.statusLabel !== undefined) {
      config.statusLabel = validateEnum(body.statusLabel, 'statusLabel', EMPLOYEE_STATUS_LABELS);
    }
    if (body.automationEnabled !== undefined) {
      if (typeof body.automationEnabled !== 'boolean') {
        throw new ApiError(400, 'VALIDATION_ERROR', 'automationEnabled must be a boolean.');
      }
      config.automationEnabled = body.automationEnabled;
    }
    if (body.maxConcurrentTasks !== undefined) {
      if (
        typeof body.maxConcurrentTasks !== 'number' ||
        !Number.isInteger(body.maxConcurrentTasks) ||
        body.maxConcurrentTasks < 1 ||
        body.maxConcurrentTasks > 50
      ) {
        throw new ApiError(
          400,
          'VALIDATION_ERROR',
          'maxConcurrentTasks must be an integer between 1 and 50.'
        );
      }
      config.maxConcurrentTasks = body.maxConcurrentTasks;
    }
    if (body.notes !== undefined) {
      config.notes = validateString(body.notes, 'notes', { min: 0, max: 2000 });
    }
    if (body.modelConfig !== undefined) {
      config.modelConfig = sanitizeDeepObject(body.modelConfig, 3);
    }
    if (body.schedule !== undefined) {
      config.schedule = sanitizeDeepObject(body.schedule, 3);
    }

    const existing = await db.get('employees', code);
    const saved = existing
      ? await db.patch('employees', code, config)
      : await db.put('employees', code, config);

    await recordActivity({
      employeeCode: code,
      action: `Updated employee configuration for ${code}`,
      detail: `Updated keys: ${Object.keys(config).filter((k) => k !== 'employeeCode').join(', ') || 'none'}.`,
      type: 'settings',
      actor: session.displayName,
    });

    sendOk(res, existing ? 200 : 201, { employee: saved });
  });
}

/**
 * Permanent cloud/local media metadata + presigned direct upload/download endpoint.
 * Large videos use presigned PUT/GET URLs directly with S3/R2/MinIO to bypass serverless payload caps.
 */
export async function handleMediaRequest(
  req: BackendRequestLike,
  res: BackendResponseLike
): Promise<void> {
  await withSafe(res, 'media', async () => {
    const method = assertAllowedMethod(req, res, ['GET', 'POST', 'DELETE']);
    if (!method) return;

    const session = requireAuth(req, res);
    if (!session) return;

    await ensureBackendInitialized();
    const db = getDatabaseAdapter();
    const storage = getStorageAdapter();
    const params = getQueryParams(req);

    if (method === 'GET') {
      if (params.id) {
        const id = validateId(params.id, 'id');
        const record = await db.get('media', id);
        if (!record) throw new ApiError(404, 'NOT_FOUND', 'Media record not found.');

        if (params.download === 'true' && typeof record.storageKey === 'string') {
          if (storage.createPresignedUrl) {
            const signed = await storage.createPresignedUrl({
              method: 'GET',
              key: record.storageKey,
              expiresInSeconds: 900,
            });
            sendOk(res, 200, {
              media: record,
              mode: 'presigned',
              download: signed,
            });
            return;
          }

          if (storage.getBuffer) {
            const obj = await storage.getBuffer(record.storageKey);
            if (!obj) throw new ApiError(404, 'NOT_FOUND', 'Media file missing in storage.');
            if (obj.sizeBytes > DIRECT_UPLOAD_MAX_BYTES) {
              throw new ApiError(
                413,
                'PAYLOAD_TOO_LARGE',
                'File exceeds inline download cap; configure S3/R2 for presigned downloads.'
              );
            }
            sendOk(res, 200, {
              media: record,
              mode: 'inline',
              contentBase64: obj.buffer.toString('base64'),
              contentType: obj.contentType,
            });
            return;
          }
        }

        sendOk(res, 200, { media: record });
        return;
      }

      const where: Record<string, string> = {};
      if (params.category) {
        const cat = validateEnum(params.category, 'category', MEDIA_CATEGORIES);
        if (cat) where.category = cat;
      }
      if (params.employeeCode) {
        const emp = validateEmployeeCode(params.employeeCode, 'employeeCode');
        if (emp) where.employeeCode = emp;
      }
      const items = await db.list('media', {
        where: Object.keys(where).length > 0 ? where : undefined,
        orderBy: 'createdAt',
        order: 'desc',
        limit: parseLimit(params.limit, 50, 200),
      });
      sendOk(res, 200, { storageProvider: storage.provider, items, count: items.length });
      return;
    }

    if (!assertTrustedMutation(req, res)) return;

    if (method === 'DELETE') {
      const id = validateId(params.id, 'id');
      const record = await db.get('media', id);
      if (!record) throw new ApiError(404, 'NOT_FOUND', 'Media record not found.');
      if (typeof record.storageKey === 'string') {
        await storage.delete(record.storageKey);
      }
      await db.delete('media', id);
      await recordActivity({
        employeeCode: typeof record.employeeCode === 'string' ? record.employeeCode : 'E01',
        action: `Deleted media ${id}`,
        detail: `Removed ${String(record.displayName ?? id)} from ${storage.provider} storage.`,
        type: 'system',
        actor: session.displayName,
      });
      sendOk(res, 200, { deleted: true, id });
      return;
    }

    // POST actions: request-upload | confirm-upload | upload
    const body = await readJsonBody(req, 3 * 1024 * 1024);
    const action =
      validateEnum(body.action, 'action', ['request-upload', 'confirm-upload', 'upload'] as const, {
        optional: true,
      }) ?? 'request-upload';

    if (action === 'confirm-upload') {
      const id = validateId(body.id, 'id');
      const record = await db.get('media', id);
      if (!record || typeof record.storageKey !== 'string') {
        throw new ApiError(404, 'NOT_FOUND', 'Media record not found.');
      }

      const meta = storage.head
        ? await storage.head(record.storageKey)
        : await storage.get(record.storageKey);
      if (!meta) {
        throw new ApiError(404, 'NOT_FOUND', 'Uploaded file was not found in object storage.');
      }

      const updated = await db.patch('media', id, {
        status: 'ready',
        sizeBytes: meta.sizeBytes,
        verifiedAt: new Date().toISOString(),
        ...(meta.etag ? { etag: meta.etag } : {}),
      });
      sendOk(res, 200, { media: updated });
      return;
    }

    if (action === 'upload') {
      const filename = validateString(body.filename, 'filename', { min: 1, max: 160 }) as string;
      const contentType = validateString(body.contentType, 'contentType', {
        min: 3,
        max: 100,
      }) as string;
      const contentBase64 = validateString(body.contentBase64, 'contentBase64', {
        min: 1,
        max: 4 * 1024 * 1024,
      }) as string;
      const employeeCode = validateEmployeeCode(body.employeeCode, 'employeeCode', true) ?? 'E01';

      const buffer = Buffer.from(contentBase64, 'base64');
      if (buffer.byteLength === 0 || buffer.byteLength > DIRECT_UPLOAD_MAX_BYTES) {
        throw new ApiError(
          413,
          'PAYLOAD_TOO_LARGE',
          'Direct uploads are limited to 2 MB. Use action "request-upload" with S3/R2 for large files.'
        );
      }

      const validated = validateMediaUpload({
        filename,
        contentType,
        sizeBytes: buffer.byteLength,
      });

      const meta = storage.putBuffer
        ? await storage.putBuffer(validated.storageKey, buffer, validated.contentType)
        : await storage.put(validated.storageKey, buffer.toString('utf8'), validated.contentType);

      const saved = await db.put('media', validated.id, {
        displayName: validated.displayName,
        contentType: validated.contentType,
        category: validated.category,
        sizeBytes: meta.sizeBytes,
        storageKey: validated.storageKey,
        storageProvider: storage.provider,
        employeeCode,
        status: 'ready',
        uploadedBy: session.displayName,
      });

      await recordActivity({
        employeeCode,
        action: `Uploaded media: ${validated.displayName}`,
        detail: `${validated.category} (${meta.sizeBytes} bytes) stored in ${storage.provider}.`,
        type: 'system',
        actor: session.displayName,
      });

      sendOk(res, 201, { media: saved });
      return;
    }

    // request-upload
    const filename = validateString(body.filename, 'filename', { min: 1, max: 160 }) as string;
    const contentType = validateString(body.contentType, 'contentType', {
      min: 3,
      max: 100,
    }) as string;
    const sizeBytes = Number(body.sizeBytes);
    const employeeCode = validateEmployeeCode(body.employeeCode, 'employeeCode', true) ?? 'E01';

    const validated = validateMediaUpload({ filename, contentType, sizeBytes });

    const record = await db.put('media', validated.id, {
      displayName: validated.displayName,
      contentType: validated.contentType,
      category: validated.category,
      expectedSizeBytes: sizeBytes,
      storageKey: validated.storageKey,
      storageProvider: storage.provider,
      employeeCode,
      status: 'pending',
      uploadedBy: session.displayName,
    });

    if (storage.createPresignedUrl) {
      const upload = await storage.createPresignedUrl({
        method: 'PUT',
        key: validated.storageKey,
        contentType: validated.contentType,
        expiresInSeconds: 900,
      });
      sendOk(res, 201, {
        media: record,
        mode: 'presigned',
        upload,
      });
      return;
    }

    sendOk(res, 201, {
      media: record,
      mode: 'direct',
      maxDirectBytes: DIRECT_UPLOAD_MAX_BYTES,
      warning: 'Configure S3/R2/MinIO for direct presigned large-file uploads.',
    });
  });
}

/**
 * Scheduled backup endpoint for Vercel Cron, GitHub Actions, Docker cron, or AWS EventBridge.
 * Secured strictly by Bearer CRON_SECRET (constant-time check; fails closed when unset).
 */
export async function handleCronBackupRequest(
  req: BackendRequestLike,
  res: BackendResponseLike
): Promise<void> {
  await withSafe(res, 'cron_backup', async () => {
    const method = assertAllowedMethod(req, res, ['GET', 'POST']);
    if (!method) return;

    const configuredSecret = (process.env.CRON_SECRET || '').trim();
    if (!configuredSecret) {
      throw new ApiError(
        503,
        'SERVICE_UNAVAILABLE',
        'Scheduled backups are disabled because CRON_SECRET is not configured.'
      );
    }

    const authHeader = getHeaderValue(req.headers, 'authorization') || '';
    const match = /^Bearer\s+(.+)$/i.exec(authHeader);
    if (!match || !constantTimeEquals(match[1].trim(), configuredSecret)) {
      throw new ApiError(401, 'UNAUTHORIZED', 'Invalid cron authorization token.');
    }

    await ensureBackendInitialized();
    const db = getDatabaseAdapter();
    const storage = getStorageAdapter();
    const snapshot = await createBackupSnapshot(db);
    const summary = await saveBackupToStorage(snapshot, db, storage);

    await recordActivity({
      employeeCode: 'E01',
      action: `Scheduled backup ${summary.id} completed`,
      detail: `Saved ${summary.recordCount} records to ${storage.provider} storage.`,
      type: 'backup',
      actor: 'cron',
    });

    sendOk(res, 200, { ok: true, backup: summary });
  });
}
