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

export class MemoryDatabaseAdapter implements DatabaseAdapter {
  readonly provider = 'memory';
  private readonly store: Map<CollectionName, Map<string, DbRecord>>;

  constructor() {
    this.store = new Map();
    for (const collection of ALL_COLLECTIONS) {
      this.store.set(collection, new Map());
    }
  }

  private getCollection(collection: CollectionName): Map<string, DbRecord> {
    let map = this.store.get(collection);
    if (!map) {
      map = new Map();
      this.store.set(collection, map);
    }
    return map;
  }

  async get(collection: CollectionName, id: string): Promise<DbRecord | null> {
    const record = this.getCollection(collection).get(id);
    return record ? cloneRecord(record) : null;
  }

  async list(collection: CollectionName, options?: QueryOptions): Promise<DbRecord[]> {
    const items = Array.from(this.getCollection(collection).values());
    return applyQueryOptions(items, options);
  }

  async put(
    collection: CollectionName,
    id: string,
    data: Record<string, unknown>
  ): Promise<DbRecord> {
    const map = this.getCollection(collection);
    const existing = map.get(id);
    const now = new Date().toISOString();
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
    map.set(id, record);
    return cloneRecord(record);
  }

  async patch(
    collection: CollectionName,
    id: string,
    patchData: Record<string, unknown>
  ): Promise<DbRecord | null> {
    const map = this.getCollection(collection);
    const existing = map.get(id);
    if (!existing) return null;
    const updated: DbRecord = {
      ...cloneRecord(existing),
      ...cloneRecord(patchData),
      id,
      createdAt: existing.createdAt,
      updatedAt: new Date().toISOString(),
    };
    map.set(id, updated);
    return cloneRecord(updated);
  }

  async delete(collection: CollectionName, id: string): Promise<boolean> {
    return this.getCollection(collection).delete(id);
  }

  async exportAll(): Promise<DatabaseSnapshot> {
    const snapshot = createEmptySnapshot();
    for (const collection of ALL_COLLECTIONS) {
      snapshot[collection] = Array.from(this.getCollection(collection).values()).map((record) =>
        cloneRecord(record)
      );
    }
    return snapshot;
  }

  async importAll(snapshot: DatabaseSnapshot): Promise<void> {
    for (const collection of ALL_COLLECTIONS) {
      const map = new Map<string, DbRecord>();
      const rows = snapshot[collection] ?? [];
      for (const row of rows) {
        if (row && typeof row.id === 'string') {
          map.set(row.id, cloneRecord(row));
        }
      }
      this.store.set(collection, map);
    }
  }

  async healthCheck(): Promise<DbHealth> {
    const start = Date.now();
    return {
      ok: true,
      provider: this.provider,
      latencyMs: Date.now() - start,
      durable: false,
      warning: 'In-memory database resets on restart. Configure PostgreSQL for production.',
    };
  }
}
