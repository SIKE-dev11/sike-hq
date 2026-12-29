import { LocalStorageAdapter } from './localAdapter.ts';
import { MemoryStorageAdapter } from './memoryAdapter.ts';
import { S3CompatibleStorageAdapter } from './s3Adapter.ts';
import type { StorageAdapter } from './types.ts';

export type StorageAdapterFactory = () => StorageAdapter;

const registry = new Map<string, StorageAdapterFactory>();
registry.set('memory', () => new MemoryStorageAdapter());
registry.set('local', () => new LocalStorageAdapter(process.env.SIKE_STORAGE_DIR));
registry.set('s3', () => new S3CompatibleStorageAdapter());
registry.set('r2', () => new S3CompatibleStorageAdapter());
registry.set('minio', () => new S3CompatibleStorageAdapter());

let activeAdapter: StorageAdapter | null = null;
let activeProviderName: string | null = null;

/**
 * Register a custom storage adapter (e.g., GCS, Azure Blob, Firebase Storage)
 * without changing any backend route or backup logic.
 */
export function registerStorageAdapter(provider: string, factory: StorageAdapterFactory): void {
  const key = provider.trim().toLowerCase();
  if (!key) return;
  registry.set(key, factory);
  if (activeProviderName === key) {
    activeAdapter = null;
    activeProviderName = null;
  }
}

export function getConfiguredStorageProvider(): string {
  const explicit = (process.env.SIKE_STORAGE_PROVIDER || '').trim().toLowerCase();
  if (explicit) return explicit;
  if (
    (process.env.S3_BUCKET || '').trim() &&
    (process.env.S3_ACCESS_KEY_ID || '').trim() &&
    (process.env.S3_SECRET_ACCESS_KEY || '').trim()
  ) {
    return 's3';
  }
  return 'memory';
}

export function getStorageAdapter(): StorageAdapter {
  const requested = getConfiguredStorageProvider();
  if (activeAdapter && activeProviderName === requested) {
    return activeAdapter;
  }

  const factory = registry.get(requested);
  if (!factory) {
    throw new Error(
      `Unsupported SIKE_STORAGE_PROVIDER "${requested}". Registered providers: ${Array.from(registry.keys()).join(', ')}.`
    );
  }

  activeAdapter = factory();
  activeProviderName = requested;
  return activeAdapter;
}

export function resetStorageAdapterCache(): void {
  activeAdapter = null;
  activeProviderName = null;
}

export * from './types.ts';
