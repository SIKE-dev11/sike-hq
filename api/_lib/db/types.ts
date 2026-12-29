export const ALL_COLLECTIONS = [
  'settings',
  'tasks',
  'approvals',
  'activities',
  'messages',
  'employees',
  'media',
  'migrations',
  'backups',
  'records',
] as const;

export type CollectionName = (typeof ALL_COLLECTIONS)[number];

export interface DbRecord {
  id: string;
  createdAt: string;
  updatedAt: string;
  [key: string]: unknown;
}

export interface QueryOptions {
  where?: Record<string, string | number | boolean | null>;
  orderBy?: 'createdAt' | 'updatedAt';
  order?: 'asc' | 'desc';
  limit?: number;
}

export interface DbHealth {
  ok: boolean;
  provider: string;
  latencyMs: number;
  durable?: boolean;
  warning?: string;
}

export type DatabaseSnapshot = Record<CollectionName, DbRecord[]>;

export interface DatabaseAdapter {
  readonly provider: string;
  get(collection: CollectionName, id: string): Promise<DbRecord | null>;
  list(collection: CollectionName, options?: QueryOptions): Promise<DbRecord[]>;
  put(collection: CollectionName, id: string, data: Record<string, unknown>): Promise<DbRecord>;
  patch(
    collection: CollectionName,
    id: string,
    patchData: Record<string, unknown>
  ): Promise<DbRecord | null>;
  delete(collection: CollectionName, id: string): Promise<boolean>;
  exportAll(): Promise<DatabaseSnapshot>;
  importAll(snapshot: DatabaseSnapshot): Promise<void>;
  healthCheck(): Promise<DbHealth>;
  close?(): Promise<void>;
}

export function createEmptySnapshot(): DatabaseSnapshot {
  return {
    settings: [],
    tasks: [],
    approvals: [],
    activities: [],
    messages: [],
    employees: [],
    media: [],
    migrations: [],
    backups: [],
    records: [],
  };
}

export function cloneRecord<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export function applyQueryOptions(records: DbRecord[], options?: QueryOptions): DbRecord[] {
  let result = records.slice();

  if (options?.where) {
    const entries = Object.entries(options.where);
    result = result.filter((record) =>
      entries.every(([field, expected]) => record[field] === expected)
    );
  }

  const orderBy = options?.orderBy ?? 'createdAt';
  const order = options?.order ?? 'desc';
  result.sort((a, b) => {
    const av = String(a[orderBy] ?? '');
    const bv = String(b[orderBy] ?? '');
    if (av === bv) return 0;
    return order === 'asc' ? (av < bv ? -1 : 1) : av > bv ? -1 : 1;
  });

  if (typeof options?.limit === 'number' && options.limit >= 0) {
    result = result.slice(0, options.limit);
  }

  return result.map((record) => cloneRecord(record));
}
