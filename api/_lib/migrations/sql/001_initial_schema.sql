-- SIKE Phase 1 PostgreSQL Initial Schema (Additive / Idempotent)
-- Compatible with any PostgreSQL 14+ provider: Supabase, Neon, RDS, Cloud SQL, Railway, Render, Docker.
-- Note: Never drop tables or delete newer columns in routine app rollbacks so Vercel Instant Rollback remains safe.

CREATE TABLE IF NOT EXISTS sike_settings (
  id TEXT PRIMARY KEY,
  data JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_sike_settings_created_at ON sike_settings (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_sike_settings_data_gin ON sike_settings USING GIN (data);

CREATE TABLE IF NOT EXISTS sike_tasks (
  id TEXT PRIMARY KEY,
  data JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_sike_tasks_created_at ON sike_tasks (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_sike_tasks_data_gin ON sike_tasks USING GIN (data);

CREATE TABLE IF NOT EXISTS sike_approvals (
  id TEXT PRIMARY KEY,
  data JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_sike_approvals_created_at ON sike_approvals (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_sike_approvals_data_gin ON sike_approvals USING GIN (data);

CREATE TABLE IF NOT EXISTS sike_activities (
  id TEXT PRIMARY KEY,
  data JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_sike_activities_created_at ON sike_activities (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_sike_activities_data_gin ON sike_activities USING GIN (data);

CREATE TABLE IF NOT EXISTS sike_messages (
  id TEXT PRIMARY KEY,
  data JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_sike_messages_created_at ON sike_messages (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_sike_messages_data_gin ON sike_messages USING GIN (data);

CREATE TABLE IF NOT EXISTS sike_employees (
  id TEXT PRIMARY KEY,
  data JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_sike_employees_created_at ON sike_employees (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_sike_employees_data_gin ON sike_employees USING GIN (data);

CREATE TABLE IF NOT EXISTS sike_media (
  id TEXT PRIMARY KEY,
  data JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_sike_media_created_at ON sike_media (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_sike_media_data_gin ON sike_media USING GIN (data);

CREATE TABLE IF NOT EXISTS sike_migrations (
  id TEXT PRIMARY KEY,
  data JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_sike_migrations_created_at ON sike_migrations (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_sike_migrations_data_gin ON sike_migrations USING GIN (data);

CREATE TABLE IF NOT EXISTS sike_backups (
  id TEXT PRIMARY KEY,
  data JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_sike_backups_created_at ON sike_backups (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_sike_backups_data_gin ON sike_backups USING GIN (data);

CREATE TABLE IF NOT EXISTS sike_records (
  id TEXT PRIMARY KEY,
  data JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_sike_records_created_at ON sike_records (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_sike_records_data_gin ON sike_records USING GIN (data);
