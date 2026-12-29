import crypto from 'crypto';
import type { DatabaseAdapter } from '../db/types.ts';

export interface MigrationDefinition {
  id: string;
  description: string;
  up: (db: DatabaseAdapter) => Promise<void>;
}

export interface AppliedMigration {
  id: string;
  description: string;
  checksum: string;
  appliedAt: string;
}

export const DEFAULT_SETTINGS_DOC_ID = 'workspace';

export const BASELINE_MIGRATIONS: readonly MigrationDefinition[] = [
  {
    id: '001_init_schema',
    description: 'Initialize backend schema metadata record.',
    up: async (db) => {
      await db.put('records', 'schema_meta', {
        schemaVersion: 1,
        initializedAt: new Date().toISOString(),
        runtime: 'platform-independent',
      });
    },
  },
  {
    id: '002_default_settings',
    description: 'Seed default workspace settings document if absent.',
    up: async (db) => {
      const existing = await db.get('settings', DEFAULT_SETTINGS_DOC_ID);
      if (!existing) {
        await db.put('settings', DEFAULT_SETTINGS_DOC_ID, {
          preset: 'full',
          reducedMotion: false,
          sidebarCollapsed: false,
          compactDensity: false,
          demoPaused: false,
          panels: null,
        });
      }
    },
  },
  {
    id: '003_audit_baseline',
    description: 'Record baseline backend initialization activity entry.',
    up: async (db) => {
      await db.put('activities', 'act_baseline_init', {
        employeeCode: 'E01',
        action: 'Backend foundation initialized',
        detail: 'Migrations, database adapter, storage adapter, and audit logging are ready.',
        type: 'system',
        actor: 'system',
      });
    },
  },
];

function computeChecksum(migration: MigrationDefinition): string {
  return crypto
    .createHash('sha256')
    .update(`${migration.id}:${migration.description}`)
    .digest('hex')
    .slice(0, 16);
}

export async function listAppliedMigrations(db: DatabaseAdapter): Promise<AppliedMigration[]> {
  const rows = await db.list('migrations', { orderBy: 'createdAt', order: 'asc', limit: 500 });
  return rows.map((row) => ({
    id: row.id,
    description: typeof row.description === 'string' ? row.description : '',
    checksum: typeof row.checksum === 'string' ? row.checksum : '',
    appliedAt: typeof row.appliedAt === 'string' ? row.appliedAt : row.createdAt,
  }));
}

export async function runMigrations(
  db: DatabaseAdapter,
  migrations: readonly MigrationDefinition[] = BASELINE_MIGRATIONS
): Promise<{ applied: string[]; skipped: string[]; totalApplied: number }> {
  const existing = await listAppliedMigrations(db);
  const existingIds = new Set(existing.map((m) => m.id));

  const applied: string[] = [];
  const skipped: string[] = [];

  for (const migration of migrations) {
    if (existingIds.has(migration.id)) {
      skipped.push(migration.id);
      continue;
    }

    await migration.up(db);
    await db.put('migrations', migration.id, {
      description: migration.description,
      checksum: computeChecksum(migration),
      appliedAt: new Date().toISOString(),
    });
    applied.push(migration.id);
  }

  return {
    applied,
    skipped,
    totalApplied: existingIds.size + applied.length,
  };
}
