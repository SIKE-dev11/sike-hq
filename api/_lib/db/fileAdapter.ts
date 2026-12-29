import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { ApiError } from '../errors.ts';
import {
  ALL_COLLECTIONS,
  applyQueryOptions,
  cloneRecord,
  createEmptySnapshot,
  type CollectionName,
  type DatabaseAdapter,
  type DatabaseSnapshot,
  type DbHealth,
  type DbRecord,
  type QueryOptions,
} from './types.ts';

function resolveConfinedFilePath(configuredPath: string | undefined): string {
  const defaultBaseDir = path.resolve(process.cwd(), '.sike-data');
  const rawPath = (configuredPath || '').trim();
  if (!rawPath) {
    return path.join(defaultBaseDir, 'db.json');
  }
  if (rawPath.includes('\0')) {
    throw new ApiError(400, 'BAD_REQUEST', 'Database file path contains invalid characters.');
  }

  if (path.isAbsolute(rawPath)) {
    const resolved = path.resolve(rawPath);
    if (!resolved.endsWith('.json')) {
      throw new ApiError(400, 'BAD_REQUEST', 'SIKE_DB_FILE must end with .json.');
    }
    return resolved;
  }

  const resolved = path.resolve(defaultBaseDir, rawPath);
  if (!resolved.startsWith(defaultBaseDir + path.sep)) {
    throw new ApiError(400, 'BAD_REQUEST', 'Relative SIKE_DB_FILE escapes the data directory.');
  }
  if (!resolved.endsWith('.json')) {
    throw new ApiError(400, 'BAD_REQUEST', 'SIKE_DB_FILE must end with .json.');
  }
  return resolved;
}

export class FileDatabaseAdapter implements DatabaseAdapter {
  readonly provider = 'file';
  private readonly filePath: string;
  private cache: DatabaseSnapshot | null = null;

  constructor(configuredPath?: string) {
    this.filePath = resolveConfinedFilePath(configuredPath);
  }

  private ensureParentDir(): void {
    const parent = path.dirname(this.filePath);
    if (!fs.existsSync(parent)) {
      fs.mkdirSync(parent, { recursive: true, mode: 0o700 });
    }
  }

  private load(): DatabaseSnapshot {
    if (this.cache) return this.cache;
    if (!fs.existsSync(this.filePath)) {
      const empty = createEmptySnapshot();
      this.cache = empty;
      return empty;
    }

    const raw = fs.readFileSync(this.filePath, 'utf8');
    if (!raw.trim()) {
      const empty = createEmptySnapshot();
      this.cache = empty;
      return empty;
    }

    const parsed = JSON.parse(raw) as Partial<DatabaseSnapshot>;
    const normalized = createEmptySnapshot();
    for (const collection of ALL_COLLECTIONS) {
      const rows = parsed[collection];
      if (Array.isArray(rows)) {
        normalized[collection] = rows.filter(
          (row): row is DbRecord => Boolean(row && typeof row === 'object' && typeof row.id === 'string')
        );
      }
    }
    this.cache = normalized;
    return normalized;
  }

  private persist(snapshot: DatabaseSnapshot): void {
    this.ensureParentDir();
    const tmpPath = `${this.filePath}.${crypto.randomBytes(6).toString('hex')}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(snapshot, null, 2), { encoding: 'utf8', mode: 0o600 });
    fs.renameSync(tmpPath, this.filePath);
    this.cache = snapshot;
  }

  async get(collection: CollectionName, id: string): Promise<DbRecord | null> {
    const data = this.load();
    const match = data[collection].find((item) => item.id === id);
    return match ? cloneRecord(match) : null;
  }

  async list(collection: CollectionName, options?: QueryOptions): Promise<DbRecord[]> {
    const data = this.load();
    return applyQueryOptions(data[collection], options);
  }

  async put(
    collection: CollectionName,
    id: string,
    data: Record<string, unknown>
  ): Promise<DbRecord> {
    const snapshot = cloneRecord(this.load());
    const rows = snapshot[collection];
    const idx = rows.findIndex((item) => item.id === id);
    const now = new Date().toISOString();
    const existing = idx >= 0 ? rows[idx] : undefined;

    const record: DbRecord = {
      ...cloneRecord(data),
      id,
      createdAt:
        typeof existing?.createdAt === 'string'
          ? existing.createdAt
          : typeof data.createdAt === 'string'
            ? data.createdAt
            : now,
      updatedAt: now,
    };

    if (idx >= 0) {
      rows[idx] = record;
    } else {
      rows.push(record);
    }

    this.persist(snapshot);
    return cloneRecord(record);
  }

  async patch(
    collection: CollectionName,
    id: string,
    patchData: Record<string, unknown>
  ): Promise<DbRecord | null> {
    const snapshot = cloneRecord(this.load());
    const rows = snapshot[collection];
    const idx = rows.findIndex((item) => item.id === id);
    if (idx === -1) return null;

    const existing = rows[idx];
    const updated: DbRecord = {
      ...cloneRecord(existing),
      ...cloneRecord(patchData),
      id,
      createdAt: existing.createdAt,
      updatedAt: new Date().toISOString(),
    };
    rows[idx] = updated;
    this.persist(snapshot);
    return cloneRecord(updated);
  }

  async delete(collection: CollectionName, id: string): Promise<boolean> {
    const snapshot = cloneRecord(this.load());
    const before = snapshot[collection].length;
    snapshot[collection] = snapshot[collection].filter((item) => item.id !== id);
    if (snapshot[collection].length === before) return false;
    this.persist(snapshot);
    return true;
  }

  async exportAll(): Promise<DatabaseSnapshot> {
    return cloneRecord(this.load());
  }

  async importAll(snapshot: DatabaseSnapshot): Promise<void> {
    const normalized = createEmptySnapshot();
    for (const collection of ALL_COLLECTIONS) {
      normalized[collection] = (snapshot[collection] ?? []).map((row) => cloneRecord(row));
    }
    this.persist(normalized);
  }

  async healthCheck(): Promise<DbHealth> {
    const start = Date.now();
    const isEphemeral = process.env.VERCEL === '1' || Boolean(process.env.AWS_LAMBDA_FUNCTION_NAME);
    try {
      this.ensureParentDir();
      this.load();
      return {
        ok: true,
        provider: this.provider,
        latencyMs: Date.now() - start,
        durable: !isEphemeral,
        ...(isEphemeral
          ? { warning: 'Local file database is ephemeral on serverless platforms. Configure PostgreSQL.' }
          : {}),
      };
    } catch {
      return {
        ok: false,
        provider: this.provider,
        latencyMs: Date.now() - start,
        durable: false,
      };
    }
  }
}
