import crypto from 'crypto';
import { constantTimeEquals } from './auth.ts';
import {
  ALL_COLLECTIONS,
  createEmptySnapshot,
  getDatabaseAdapter,
  type CollectionName,
  type DatabaseAdapter,
  type DatabaseSnapshot,
  type DbRecord,
} from './db/index.ts';
import { ApiError } from './errors.ts';
import { getStorageAdapter, type StorageAdapter } from './storage/index.ts';

export const BACKUP_FORMAT_VERSION = 1;
const BACKUP_STORAGE_PREFIX = 'backups/';
const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export interface BackupSnapshot {
  formatVersion: number;
  id: string;
  createdAt: string;
  sourceProvider: string;
  recordCount: number;
  checksum: string;
  data: DatabaseSnapshot;
}

export interface BackupSummary {
  id: string;
  storageKey: string;
  createdAt: string;
  recordCount: number;
  checksum: string;
  sizeBytes: number;
}

function assertNoForbiddenKeys(value: unknown, depth = 0): void {
  if (depth > 8 || value === null || typeof value !== 'object') return;
  if (Array.isArray(value)) {
    for (const item of value) assertNoForbiddenKeys(item, depth + 1);
    return;
  }
  const obj = value as Record<string, unknown>;
  for (const key of Object.keys(obj)) {
    if (FORBIDDEN_KEYS.has(key)) {
      throw new ApiError(400, 'VALIDATION_ERROR', 'Backup snapshot contains forbidden property key.');
    }
    assertNoForbiddenKeys(obj[key], depth + 1);
  }
}

function computeSnapshotChecksum(data: DatabaseSnapshot): string {
  const normalized: Record<string, DbRecord[]> = {};
  for (const collection of ALL_COLLECTIONS) {
    normalized[collection] = (data[collection] ?? []).slice().sort((a, b) => (a.id < b.id ? -1 : 1));
  }
  return crypto.createHash('sha256').update(JSON.stringify(normalized)).digest('hex');
}

function countRecords(data: DatabaseSnapshot): number {
  let total = 0;
  for (const collection of ALL_COLLECTIONS) {
    total += (data[collection] ?? []).length;
  }
  return total;
}

export async function createBackupSnapshot(
  db: DatabaseAdapter = getDatabaseAdapter()
): Promise<BackupSnapshot> {
  const data = await db.exportAll();
  const id = `bkp_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
  return {
    formatVersion: BACKUP_FORMAT_VERSION,
    id,
    createdAt: new Date().toISOString(),
    sourceProvider: db.provider,
    recordCount: countRecords(data),
    checksum: computeSnapshotChecksum(data),
    data,
  };
}

export async function saveBackupToStorage(
  snapshot: BackupSnapshot,
  db: DatabaseAdapter = getDatabaseAdapter(),
  storage: StorageAdapter = getStorageAdapter()
): Promise<BackupSummary> {
  const storageKey = `${BACKUP_STORAGE_PREFIX}${snapshot.id}.json`;
  const serialized = JSON.stringify(snapshot);
  const meta = await storage.put(storageKey, serialized, 'application/json');

  await db.put('backups', snapshot.id, {
    storageKey,
    recordCount: snapshot.recordCount,
    checksum: snapshot.checksum,
    sizeBytes: meta.sizeBytes,
    sourceProvider: snapshot.sourceProvider,
    formatVersion: snapshot.formatVersion,
  });

  return {
    id: snapshot.id,
    storageKey,
    createdAt: snapshot.createdAt,
    recordCount: snapshot.recordCount,
    checksum: snapshot.checksum,
    sizeBytes: meta.sizeBytes,
  };
}

export async function listBackups(
  db: DatabaseAdapter = getDatabaseAdapter()
): Promise<BackupSummary[]> {
  const rows = await db.list('backups', { orderBy: 'createdAt', order: 'desc', limit: 100 });
  return rows.map((row) => ({
    id: row.id,
    storageKey: typeof row.storageKey === 'string' ? row.storageKey : '',
    createdAt: row.createdAt,
    recordCount: typeof row.recordCount === 'number' ? row.recordCount : 0,
    checksum: typeof row.checksum === 'string' ? row.checksum : '',
    sizeBytes: typeof row.sizeBytes === 'number' ? row.sizeBytes : 0,
  }));
}

export function validateBackupSnapshot(raw: unknown): BackupSnapshot {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Backup snapshot must be a JSON object.');
  }

  assertNoForbiddenKeys(raw);

  const candidate = raw as Record<string, unknown>;
  if (candidate.formatVersion !== BACKUP_FORMAT_VERSION) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Unsupported backup formatVersion.');
  }
  if (typeof candidate.checksum !== 'string' || !/^[a-f0-9]{64}$/.test(candidate.checksum)) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Backup snapshot is missing a valid SHA-256 checksum.');
  }
  if (!candidate.data || typeof candidate.data !== 'object' || Array.isArray(candidate.data)) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Backup snapshot data payload is invalid.');
  }

  const sourceData = candidate.data as Record<string, unknown>;
  const normalized = createEmptySnapshot();

  for (const collection of ALL_COLLECTIONS) {
    const rows = sourceData[collection];
    if (rows === undefined) continue;
    if (!Array.isArray(rows)) {
      throw new ApiError(
        400,
        'VALIDATION_ERROR',
        `Backup collection "${collection}" must be an array.`
      );
    }
    const validRows: DbRecord[] = [];
    for (const item of rows) {
      if (!item || typeof item !== 'object' || Array.isArray(item)) {
        throw new ApiError(
          400,
          'VALIDATION_ERROR',
          `Invalid record inside backup collection "${collection}".`
        );
      }
      const record = item as Record<string, unknown>;
      if (typeof record.id !== 'string' || record.id.length === 0 || record.id.length > 128) {
        throw new ApiError(
          400,
          'VALIDATION_ERROR',
          `Record in backup collection "${collection}" has an invalid id.`
        );
      }
      validRows.push(record as DbRecord);
    }
    normalized[collection] = validRows;
  }

  const actualChecksum = computeSnapshotChecksum(normalized);
  if (!constantTimeEquals(actualChecksum, candidate.checksum)) {
    throw new ApiError(400, 'INTEGRITY_ERROR', 'Backup checksum mismatch; restore aborted.');
  }

  return {
    formatVersion: BACKUP_FORMAT_VERSION,
    id: typeof candidate.id === 'string' ? candidate.id : `bkp_import_${Date.now()}`,
    createdAt:
      typeof candidate.createdAt === 'string' ? candidate.createdAt : new Date().toISOString(),
    sourceProvider:
      typeof candidate.sourceProvider === 'string' ? candidate.sourceProvider : 'unknown',
    recordCount: countRecords(normalized),
    checksum: actualChecksum,
    data: normalized,
  };
}

export async function restoreBackupSnapshot(
  rawSnapshot: unknown,
  options: { dryRun?: boolean } = {},
  db: DatabaseAdapter = getDatabaseAdapter()
): Promise<{
  restored: boolean;
  dryRun: boolean;
  id: string;
  recordCount: number;
  collections: Record<CollectionName, number>;
}> {
  const verified = validateBackupSnapshot(rawSnapshot);
  const counts = {} as Record<CollectionName, number>;
  for (const collection of ALL_COLLECTIONS) {
    counts[collection] = verified.data[collection].length;
  }

  if (options.dryRun) {
    return {
      restored: false,
      dryRun: true,
      id: verified.id,
      recordCount: verified.recordCount,
      collections: counts,
    };
  }

  await db.importAll(verified.data);

  return {
    restored: true,
    dryRun: false,
    id: verified.id,
    recordCount: verified.recordCount,
    collections: counts,
  };
}
