import {
  normalizeStorageKey,
  type StorageAdapter,
  type StorageHealth,
  type StoredBinaryObject,
  type StoredObject,
  type StoredObjectMeta,
} from './types.ts';

interface StoredEntry extends StoredObjectMeta {
  buffer: Buffer;
}

export class MemoryStorageAdapter implements StorageAdapter {
  readonly provider = 'memory';
  private readonly objects = new Map<string, StoredEntry>();

  async put(
    rawKey: string,
    content: string,
    contentType = 'application/octet-stream'
  ): Promise<StoredObjectMeta> {
    return this.putBuffer(rawKey, Buffer.from(content, 'utf8'), contentType);
  }

  async putBuffer(
    rawKey: string,
    buffer: Buffer,
    contentType = 'application/octet-stream'
  ): Promise<StoredObjectMeta> {
    const key = normalizeStorageKey(rawKey);
    const meta: StoredObjectMeta = {
      key,
      sizeBytes: buffer.byteLength,
      contentType,
      updatedAt: new Date().toISOString(),
    };
    this.objects.set(key, { ...meta, buffer: Buffer.from(buffer) });
    return { ...meta };
  }

  async head(rawKey: string): Promise<StoredObjectMeta | null> {
    const key = normalizeStorageKey(rawKey);
    const found = this.objects.get(key);
    if (!found) return null;
    return {
      key: found.key,
      sizeBytes: found.sizeBytes,
      contentType: found.contentType,
      updatedAt: found.updatedAt,
    };
  }

  async getBuffer(rawKey: string): Promise<StoredBinaryObject | null> {
    const key = normalizeStorageKey(rawKey);
    const found = this.objects.get(key);
    if (!found) return null;
    return {
      key: found.key,
      sizeBytes: found.sizeBytes,
      contentType: found.contentType,
      updatedAt: found.updatedAt,
      buffer: Buffer.from(found.buffer),
    };
  }

  async get(rawKey: string): Promise<StoredObject | null> {
    const obj = await this.getBuffer(rawKey);
    if (!obj) return null;
    return {
      key: obj.key,
      sizeBytes: obj.sizeBytes,
      contentType: obj.contentType,
      updatedAt: obj.updatedAt,
      content: obj.buffer.toString('utf8'),
    };
  }

  async list(prefix = ''): Promise<StoredObjectMeta[]> {
    const items: StoredObjectMeta[] = [];
    for (const obj of this.objects.values()) {
      if (!prefix || obj.key.startsWith(prefix)) {
        items.push({
          key: obj.key,
          sizeBytes: obj.sizeBytes,
          contentType: obj.contentType,
          updatedAt: obj.updatedAt,
        });
      }
    }
    return items.sort((a, b) => (a.updatedAt > b.updatedAt ? -1 : 1));
  }

  async delete(rawKey: string): Promise<boolean> {
    const key = normalizeStorageKey(rawKey);
    return this.objects.delete(key);
  }

  async healthCheck(): Promise<StorageHealth> {
    const start = Date.now();
    return {
      ok: true,
      provider: this.provider,
      latencyMs: Date.now() - start,
      durable: false,
      warning: 'In-memory storage resets on restart. Configure S3/R2/MinIO for production.',
    };
  }
}
