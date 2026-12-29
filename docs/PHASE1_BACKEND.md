# SIKE — Phase 1 Backend Guide

Portable, provider-independent backend foundation for SIKE. Works without vendor lock-in or paid services and leaves the existing authentication flow, AI Office, dashboard, and UI untouched.

## 1. Architecture

- **Shared core (`api/_lib/`)**: Database adapters, storage adapters, migrations, validation, error envelopes, structured logging, backups, and route handlers.
- **Platform entrypoints**:
  - **Vercel Serverless**: `api/*.ts` and `api/cron/backup.ts` (preserves existing `vercel.json` rewrites).
  - **Node / Docker / Replit / Self-hosted**: `server.ts` (Express + graceful shutdown).
  - **Web Fetch / Edge (`Cloudflare Workers`, `Deno`, `Bun`, `Next.js App Router`)**: `api/_lib/platforms/fetchAdapter.ts` adapts any handler to standard `Request` / `Response`.

## 2. Database Configuration (PostgreSQL)

Set `SIKE_DB_PROVIDER=postgres` and configure either:
- `DATABASE_URL=postgresql://USER:PASSWORD@HOST:5432/DBNAME?sslmode=require`, **or**
- Discrete variables: `PGHOST`, `PGPORT`, `PGUSER`, `PGPASSWORD`, `PGDATABASE`, `PGSSLMODE`.

Compatible with any PostgreSQL 14+ provider (Supabase, Neon, AWS RDS, Google Cloud SQL, Railway, Render, Docker Postgres). Schema DDL is also provided in `api/_lib/migrations/sql/001_initial_schema.sql`.

For local development/testing only:
- `SIKE_DB_PROVIDER=memory` (default when `DATABASE_URL` is unset)
- `SIKE_DB_PROVIDER=file` (atomic JSON file in `.sike-data/db.json` — **not** durable on Vercel)

## 3. Permanent Object Storage (S3-Compatible)

Set `SIKE_STORAGE_PROVIDER=s3` and provide:
- `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`
- `S3_ENDPOINT` (required for R2, Backblaze B2, MinIO, DigitalOcean Spaces, Supabase S3; omit for AWS S3)
- `S3_REGION` (`auto` for Cloudflare R2, or provider region)
- `S3_FORCE_PATH_STYLE=true` (for MinIO / custom endpoints)
- `S3_PREFIX` (optional key prefix)

Large files (videos up to 500 MB) use **presigned PUT/GET URLs** via `/api/media` so browsers upload/download directly to object storage and bypass Vercel's 4.5 MB function payload cap.

## 4. Platform Compatibility Matrix

| Platform | Adapter | Status & Limitations |
| --- | --- | --- |
| **Vercel** | `api/*.ts` | Primary deployment. Filesystem is ephemeral; requires external PostgreSQL + S3/R2 for production durability. |
| **Docker** | `Dockerfile`, `docker-compose.yml` | Multi-stage Node 22 build with PostgreSQL + MinIO compose stack. Build/runtime test requires a host with Docker installed. |
| **Self-hosted Node.js** | `server.ts` | Supported with PostgreSQL or local disk + graceful `SIGTERM`/`SIGINT` shutdown. |
| **Replit** | `server.ts` | Runs directly via `npm run dev` / `npm start`. Use external PostgreSQL + S3/R2 for permanent durability. |
| **Cloudflare Workers** | `api/_lib/platforms/fetchAdapter.ts` | Web Fetch adapter verified in Node 22. Requires `nodejs_compat`, Hyperdrive/HTTP Postgres proxy for TCP `pg`, and R2 via S3 API. |
| **AWS** | `server.ts` (ECS/EC2/App Runner) or Lambda | Works on container hosts directly; Lambda requires an adapter wrapper and external RDS + S3. |
| **Firebase** | `api/_lib/platforms/fetchAdapter.ts` / Functions | Can host behind Cloud Functions v2 (Node 22); requires external PostgreSQL + S3/R2 or Cloud Storage S3-interop. |

## 5. Backups, File Recovery & Rollback Safety

- **Application Rollback**: Use **Vercel Instant Rollback** in the Vercel dashboard. Do **not** build or trigger a separate rollback endpoint.
- **Database Safety During Rollback**: All migrations are **additive and forward-compatible** (no destructive drops during routine deploys). Rolling back the application deployment will not overwrite or delete newer database records.
- **Database Backups**:
  - Manual export/save: `GET /api/backup?download=true` or `POST /api/backup` (`{ "action": "create" }`).
  - Scheduled backups: Set `CRON_SECRET` and invoke `GET/POST /api/cron/backup` with `Authorization: Bearer <CRON_SECRET>` from Vercel Cron, GitHub Actions, Docker cron, or EventBridge.
  - Optional Vercel Cron snippet (add to `vercel.json` only when desired):
    ```json
    { "crons": [{ "path": "/api/cron/backup", "schedule": "0 3 * * *" }] }
    ```
- **Safe Restoration Steps**:
  1. Test integrity first: `POST /api/backup` with `{ "action": "restore", "id": "<backup_id>", "dryRun": true }`.
  2. Restore into a **staging/test database** first and verify `/api/health`, `/api/tasks`, `/api/settings`, and `/api/employees`.
  3. Only run live restore (`"dryRun": false`) after verifying checksum match.
- **File Recovery**: Enable **object versioning** and lifecycle retention on your S3/R2/B2 bucket so accidentally deleted media or backups can be recovered from prior versions. Verify referenced keys from the `media` collection exist using `GET /api/media?id=<id>` and `confirm-upload`.
