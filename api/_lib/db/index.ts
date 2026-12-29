import { FileDatabaseAdapter } from './fileAdapter.ts';
import { MemoryDatabaseAdapter } from './memoryAdapter.ts';
import { PostgresDatabaseAdapter } from './postgresAdapter.ts';
import type { DatabaseAdapter } from './types.ts';

export type DatabaseAdapterFactory = () => DatabaseAdapter;

const registry = new Map<string, DatabaseAdapterFactory>();
registry.set('memory', () => new MemoryDatabaseAdapter());
registry.set('file', () => new FileDatabaseAdapter(process.env.SIKE_DB_FILE));
registry.set('postgres', () => new PostgresDatabaseAdapter());
registry.set('postgresql', () => new PostgresDatabaseAdapter());

let activeAdapter: DatabaseAdapter | null = null;
let activeProviderName: string | null = null;

/**
 * Register a custom database adapter (e.g., Neon, Supabase, Firestore, Cloudflare D1)
 * without changing any backend route or service logic.
 */
export function registerDatabaseAdapter(provider: string, factory: DatabaseAdapterFactory): void {
  const key = provider.trim().toLowerCase();
  if (!key) return;
  registry.set(key, factory);
  if (activeProviderName === key) {
    activeAdapter = null;
    activeProviderName = null;
  }
}

export function getConfiguredDatabaseProvider(): string {
  const explicit = (process.env.SIKE_DB_PROVIDER || '').trim().toLowerCase();
  if (explicit) return explicit;
  if ((process.env.DATABASE_URL || '').trim()) return 'postgres';
  return 'memory';
}

export function getDatabaseAdapter(): DatabaseAdapter {
  const requested = getConfiguredDatabaseProvider();
  if (activeAdapter && activeProviderName === requested) {
    return activeAdapter;
  }

  const factory = registry.get(requested);
  if (!factory) {
    throw new Error(
      `Unsupported SIKE_DB_PROVIDER "${requested}". Registered providers: ${Array.from(registry.keys()).join(', ')}.`
    );
  }

  activeAdapter = factory();
  activeProviderName = requested;
  return activeAdapter;
}

export async function closeActiveDatabaseAdapter(): Promise<void> {
  if (activeAdapter?.close) {
    await activeAdapter.close();
  }
  activeAdapter = null;
  activeProviderName = null;
}

export function resetDatabaseAdapterCache(): void {
  activeAdapter = null;
  activeProviderName = null;
}

export * from './types.ts';
