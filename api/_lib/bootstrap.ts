import { getDatabaseAdapter } from './db/index.ts';
import { logServerEvent } from './logger.ts';
import { runMigrations } from './migrations/index.ts';

let initPromise: Promise<void> | null = null;
let initError: string | null = null;

export function getLastInitError(): string | null {
  return initError;
}

export async function ensureBackendInitialized(): Promise<void> {
  if (!initPromise) {
    initPromise = (async () => {
      try {
        const db = getDatabaseAdapter();
        const result = await runMigrations(db);
        initError = null;
        if (result.applied.length > 0) {
          logServerEvent('info', 'backend.migrations.applied', {
            provider: db.provider,
            applied: result.applied,
            totalApplied: result.totalApplied,
          });
        }
      } catch (err) {
        initError = err instanceof Error ? err.message : 'Initialization failed';
        logServerEvent('error', 'backend.init.failed', { reason: initError });
        initPromise = null;
      }
    })();
  }
  await initPromise;
}

export function resetInitializationState(): void {
  initPromise = null;
  initError = null;
}
