import pg from 'pg';
import { ApiError } from '../errors.ts';
import { logServerEvent } from '../logger.ts';
import {
  ALL_COLLECTIONS,
  cloneRecord,
  createEmptySnapshot,
  type CollectionName,
  type DatabaseAdapter,
  type DatabaseSnapshot,
  type DbHealth,
  type DbRecord,
  type QueryOptions,
} from './types.ts';

const { Pool } = pg;

export interface PgQueryResult<T = Record<string, unknown>> {
  rows: T[];
  rowCount: number | null;
}

export interface PgClientLike {
  query<T = Record<string, unknown>>(text: string, values?: unknown[]): Promise<PgQueryResult<T>>;
  release(): void;
}

export interface PgPoolLike {
  query<T = Record<string, unknown>>(text: string, values?: unknown[]): Promise<PgQueryResult<T>>;
  connect(): Promise<PgClientLike>;
  end(): Promise<void>;
}

export interface PostgresAdapterOptions {
  connectionString?: string;
  host?: string;
  port?: number;
  user?: string;
  password?: string;
  database?: string;
  sslMode?: string;
  sslCa?: string;
  maxConnections?: number;
  pool?: PgPoolLike;
}

// Strict allowlist mapping logical collections to PostgreSQL tables.
// Table names are never derived from untrusted input.
const COLLECTION_TABLES: Readonly<Record<CollectionName, string>> = {
  settings: 'sike_settings',
  tasks: 'sike_tasks',
  approvals: 'sike_approvals',
  activities: 'sike_activities',
  messages: 'sike_messages',
  employees: 'sike_employees',
  media: 'sike_media',
  migrations: 'sike_migrations',
  backups: 'sike_backups',
  records: 'sike_records',
};

const SAFE_JSON_FIELD = /^[a-zA-Z0-9_]{1,64}$/;

function resolveTable(collection: CollectionName): string {
  const table = COLLECTION_TABLES[collection];
  if (!table) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Unsupported database collection.');
  }
  return table;
}

function buildSslConfig(
  connectionString: string | undefined,
  sslModeRaw: string | undefined,
  sslCa: string | undefined
): false | { rejectUnauthorized: boolean; ca?: string } {
  const mode = (sslModeRaw || '').trim().toLowerCase();
  const urlRequestsSsl =
    typeof connectionString === 'string' && /[?&]sslmode=(require|verify-ca|verify-full)/i.test(connectionString);

  if (mode === 'disable' || (!mode && !urlRequestsSsl)) {
    return false;
  }

  return {
    rejectUnauthorized: mode !== 'no-verify',
    ...(sslCa ? { ca: sslCa } : {}),
  };
}

function buildPoolConfigFromOptions(options: PostgresAdapterOptions): pg.PoolConfig {
  const connectionString = (options.connectionString ?? process.env.DATABASE_URL ?? '').trim() || undefined;
  const host = (options.host ?? process.env.PGHOST ?? '').trim() || undefined;
  const user = (options.user ?? process.env.PGUSER ?? '').trim() || undefined;
  const password = options.password ?? process.env.PGPASSWORD ?? undefined;
  const database = (options.database ?? process.env.PGDATABASE ?? '').trim() || undefined;
  const portRaw = options.port ?? (process.env.PGPORT ? Number(process.env.PGPORT) : undefined);
  const port = typeof portRaw === 'number' && Number.isFinite(portRaw) && portRaw > 0 ? portRaw : 5432;

  if (!connectionString && (!host || !database || !user)) {
    throw new ApiError(
      503,
      'SERVICE_UNAVAILABLE',
      'PostgreSQL is not configured. Set DATABASE_URL or PGHOST/PGDATABASE/PGUSER/PGPASSWORD.'
    );
  }

  const defaultMax = process.env.VERCEL ? 5 : 10;
  const configuredMax = options.maxConnections ?? Number(process.env.PG_POOL_MAX);
  const max =
    Number.isFinite(configuredMax) && configuredMax >= 1 && configuredMax <= 50
      ? Math.floor(configuredMax)
      : defaultMax;

  const ssl = buildSslConfig(
    connectionString,
    options.sslMode ?? process.env.PGSSLMODE,
    options.sslCa ?? process.env.PGSSL_CA
  );

  if (connectionString) {
    return {
      connectionString,
      max,
      idleTimeoutMillis: 10000,
      connectionTimeoutMillis: 10000,
      ssl,
    };
  }

  return {
    host,
    port,
    user,
    password,
    database,
    max,
    idleTimeoutMillis: 10000,
    connectionTimeoutMillis: 10000,
    ssl,
  };
}

function rowToRecord(row: {
  id: string;
  data: Record<string, unknown>;
  created_at: Date | string;
  updated_at: Date | string;
}): DbRecord {
  const createdAt =
    row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at);
  const updatedAt =
    row.updated_at instanceof Date ? row.updated_at.toISOString() : String(row.updated_at);
  return {
    ...cloneRecord(row.data ?? {}),
    id: row.id,
    createdAt,
    updatedAt,
  };
}

export class PostgresDatabaseAdapter implements DatabaseAdapter {
  readonly provider = 'postgres';
  private readonly options: PostgresAdapterOptions;
  private pool: PgPoolLike | null = null;
  private schemaReadyPromise: Promise<void> | null = null;

  constructor(options: PostgresAdapterOptions = {}) {
    this.options = options;
    if (options.pool) {
      this.pool = options.pool;
    }
  }

  private getPool(): PgPoolLike {
    if (!this.pool) {
      const config = buildPoolConfigFromOptions(this.options);
      const pgPool = new Pool(config);
      pgPool.on('error', () => {
        logServerEvent('error', 'db.postgres.pool_error');
      });
      this.pool = pgPool;
    }
    return this.pool;
  }

  private wrapDbError(operation: string, err: unknown): ApiError {
    if (err instanceof ApiError) return err;
    logServerEvent('error', 'db.postgres.query_failed', {
      operation,
      code: (err as { code?: string } | null)?.code ?? 'unknown',
    });
    return new ApiError(503, 'SERVICE_UNAVAILABLE', 'Database operation failed.');
  }

  async ensureSchema(): Promise<void> {
    if (!this.schemaReadyPromise) {
      this.schemaReadyPromise = (async () => {
        const pool = this.getPool();
        const client = await pool.connect();
        try {
          await client.query('BEGIN');
          for (const collection of ALL_COLLECTIONS) {
            const table = resolveTable(collection);
            await client.query(
              `CREATE TABLE IF NOT EXISTS ${table} (
                id TEXT PRIMARY KEY,
                data JSONB NOT NULL DEFAULT '{}'::jsonb,
                created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
                updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
              )`
            );
            await client.query(
              `CREATE INDEX IF NOT EXISTS idx_${table}_created_at ON ${table} (created_at DESC)`
            );
            await client.query(
              `CREATE INDEX IF NOT EXISTS idx_${table}_data_gin ON ${table} USING GIN (data)`
            );
          }
          await client.query('COMMIT');
        } catch (err) {
          await client.query('ROLLBACK').catch(() => undefined);
          this.schemaReadyPromise = null;
          throw this.wrapDbError('ensureSchema', err);
        } finally {
          client.release();
        }
      })();
    }
    await this.schemaReadyPromise;
  }

  async get(collection: CollectionName, id: string): Promise<DbRecord | null> {
    const table = resolveTable(collection);
    await this.ensureSchema();
    try {
      const result = await this.getPool().query<{
        id: string;
        data: Record<string, unknown>;
        created_at: Date | string;
        updated_at: Date | string;
      }>(`SELECT id, data, created_at, updated_at FROM ${table} WHERE id = $1 LIMIT 1`, [id]);
      if (!result.rows[0]) return null;
      return rowToRecord(result.rows[0]);
    } catch (err) {
      throw this.wrapDbError('get', err);
    }
  }

  async list(collection: CollectionName, options?: QueryOptions): Promise<DbRecord[]> {
    const table = resolveTable(collection);
    await this.ensureSchema();

    const conditions: string[] = [];
    const values: unknown[] = [];

    if (options?.where) {
      for (const [field, expected] of Object.entries(options.where)) {
        if (!SAFE_JSON_FIELD.test(field)) {
          throw new ApiError(400, 'VALIDATION_ERROR', 'Invalid filter field name.');
        }
        if (expected === null) {
          conditions.push(`data->>$${values.length + 1} IS NULL`);
          values.push(field);
        } else {
          conditions.push(`data->>$${values.length + 1} = $${values.length + 2}`);
          values.push(field, String(expected));
        }
      }
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const orderCol = options?.orderBy === 'updatedAt' ? 'updated_at' : 'created_at';
    const orderDir = options?.order === 'asc' ? 'ASC' : 'DESC';

    let limitClause = '';
    if (typeof options?.limit === 'number' && Number.isFinite(options.limit) && options.limit >= 0) {
      values.push(Math.min(Math.floor(options.limit), 1000));
      limitClause = `LIMIT $${values.length}`;
    }

    try {
      const result = await this.getPool().query<{
        id: string;
        data: Record<string, unknown>;
        created_at: Date | string;
        updated_at: Date | string;
      }>(
        `SELECT id, data, created_at, updated_at FROM ${table} ${whereClause} ORDER BY ${orderCol} ${orderDir} ${limitClause}`,
        values
      );
      return result.rows.map((row) => rowToRecord(row));
    } catch (err) {
      throw this.wrapDbError('list', err);
    }
  }

  async put(
    collection: CollectionName,
    id: string,
    data: Record<string, unknown>
  ): Promise<DbRecord> {
    const table = resolveTable(collection);
    await this.ensureSchema();
    const payload = cloneRecord(data);
    delete payload.id;
    delete payload.createdAt;
    delete payload.updatedAt;
    const now = new Date().toISOString();
    const createdAt = typeof data.createdAt === 'string' ? data.createdAt : now;

    try {
      const result = await this.getPool().query<{
        id: string;
        data: Record<string, unknown>;
        created_at: Date | string;
        updated_at: Date | string;
      }>(
        `INSERT INTO ${table} (id, data, created_at, updated_at)
         VALUES ($1, $2::jsonb, $3::timestamptz, $4::timestamptz)
         ON CONFLICT (id) DO UPDATE SET
           data = EXCLUDED.data,
           updated_at = EXCLUDED.updated_at
         RETURNING id, data, created_at, updated_at`,
        [id, JSON.stringify(payload), createdAt, now]
      );
      return rowToRecord(result.rows[0]);
    } catch (err) {
      throw this.wrapDbError('put', err);
    }
  }

  async patch(
    collection: CollectionName,
    id: string,
    patchData: Record<string, unknown>
  ): Promise<DbRecord | null> {
    const table = resolveTable(collection);
    await this.ensureSchema();
    const payload = cloneRecord(patchData);
    delete payload.id;
    delete payload.createdAt;
    delete payload.updatedAt;
    const now = new Date().toISOString();

    try {
      const result = await this.getPool().query<{
        id: string;
        data: Record<string, unknown>;
        created_at: Date | string;
        updated_at: Date | string;
      }>(
        `UPDATE ${table}
         SET data = data || $2::jsonb, updated_at = $3::timestamptz
         WHERE id = $1
         RETURNING id, data, created_at, updated_at`,
        [id, JSON.stringify(payload), now]
      );
      if (!result.rows[0]) return null;
      return rowToRecord(result.rows[0]);
    } catch (err) {
      throw this.wrapDbError('patch', err);
    }
  }

  async delete(collection: CollectionName, id: string): Promise<boolean> {
    const table = resolveTable(collection);
    await this.ensureSchema();
    try {
      const result = await this.getPool().query(`DELETE FROM ${table} WHERE id = $1`, [id]);
      return (result.rowCount ?? 0) > 0;
    } catch (err) {
      throw this.wrapDbError('delete', err);
    }
  }

  async exportAll(): Promise<DatabaseSnapshot> {
    await this.ensureSchema();
    const snapshot = createEmptySnapshot();
    try {
      for (const collection of ALL_COLLECTIONS) {
        const table = resolveTable(collection);
        const result = await this.getPool().query<{
          id: string;
          data: Record<string, unknown>;
          created_at: Date | string;
          updated_at: Date | string;
        }>(`SELECT id, data, created_at, updated_at FROM ${table} ORDER BY created_at ASC`);
        snapshot[collection] = result.rows.map((row) => rowToRecord(row));
      }
      return snapshot;
    } catch (err) {
      throw this.wrapDbError('exportAll', err);
    }
  }

  async importAll(snapshot: DatabaseSnapshot): Promise<void> {
    await this.ensureSchema();
    const client = await this.getPool().connect();
    try {
      await client.query('BEGIN');
      for (const collection of ALL_COLLECTIONS) {
        const table = resolveTable(collection);
        await client.query(`DELETE FROM ${table}`);
        const rows = snapshot[collection] ?? [];
        for (const row of rows) {
          if (!row || typeof row.id !== 'string') continue;
          const payload = cloneRecord(row);
          const createdAt =
            typeof payload.createdAt === 'string' ? payload.createdAt : new Date().toISOString();
          const updatedAt =
            typeof payload.updatedAt === 'string' ? payload.updatedAt : createdAt;
          delete (payload as Record<string, unknown>).id;
          delete (payload as Record<string, unknown>).createdAt;
          delete (payload as Record<string, unknown>).updatedAt;
          await client.query(
            `INSERT INTO ${table} (id, data, created_at, updated_at)
             VALUES ($1, $2::jsonb, $3::timestamptz, $4::timestamptz)`,
            [row.id, JSON.stringify(payload), createdAt, updatedAt]
          );
        }
      }
      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK').catch(() => undefined);
      throw this.wrapDbError('importAll', err);
    } finally {
      client.release();
    }
  }

  async healthCheck(): Promise<DbHealth> {
    const start = Date.now();
    try {
      await this.getPool().query('SELECT 1');
      return {
        ok: true,
        provider: this.provider,
        latencyMs: Date.now() - start,
        durable: true,
      };
    } catch {
      return {
        ok: false,
        provider: this.provider,
        latencyMs: Date.now() - start,
        durable: true,
        warning: 'PostgreSQL connection unavailable.',
      };
    }
  }

  async close(): Promise<void> {
    if (this.pool) {
      const target = this.pool;
      this.pool = null;
      this.schemaReadyPromise = null;
      await target.end();
    }
  }
}
