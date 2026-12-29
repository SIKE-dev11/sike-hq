export interface StoredObjectMeta {
  key: string;
  sizeBytes: number;
  contentType: string;
  updatedAt: string;
  etag?: string;
}

export interface StoredObject extends StoredObjectMeta {
  content: string;
}

export interface StoredBinaryObject extends StoredObjectMeta {
  buffer: Buffer;
}

export interface PresignedUrlOptions {
  method: 'GET' | 'PUT';
  key: string;
  contentType?: string;
  expiresInSeconds?: number;
}

export interface PresignedUrlResult {
  url: string;
  method: 'GET' | 'PUT';
  key: string;
  expiresAt: string;
  headers: Record<string, string>;
}

export interface StorageHealth {
  ok: boolean;
  provider: string;
  latencyMs: number;
  durable?: boolean;
  warning?: string;
}

export interface StorageAdapter {
  readonly provider: string;
  put(key: string, content: string, contentType?: string): Promise<StoredObjectMeta>;
  putBuffer?(key: string, buffer: Buffer, contentType?: string): Promise<StoredObjectMeta>;
  get(key: string): Promise<StoredObject | null>;
  getBuffer?(key: string): Promise<StoredBinaryObject | null>;
  head?(key: string): Promise<StoredObjectMeta | null>;
  list(prefix?: string): Promise<StoredObjectMeta[]>;
  delete(key: string): Promise<boolean>;
  createPresignedUrl?(options: PresignedUrlOptions): Promise<PresignedUrlResult>;
  healthCheck(): Promise<StorageHealth>;
}

const SAFE_KEY_PATTERN = /^[a-zA-Z0-9._-]+(?:\/[a-zA-Z0-9._-]+)*$/;

export function normalizeStorageKey(rawKey: string): string {
  const trimmed = rawKey.trim();
  if (!trimmed || trimmed.includes('\0') || trimmed.includes('\\')) {
    throw new Error('Invalid storage object key.');
  }
  const key = trimmed.replace(/^\/+/, '');
  if (!key || key.length > 256 || key.includes('..') || !SAFE_KEY_PATTERN.test(key)) {
    throw new Error('Invalid storage object key.');
  }
  return key;
}
