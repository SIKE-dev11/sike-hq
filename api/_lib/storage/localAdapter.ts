import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { ApiError } from '../errors.ts';
import {
  normalizeStorageKey,
  type StorageAdapter,
  type StorageHealth,
  type StoredObject,
  type StoredObjectMeta,
} from './types.ts';

function resolveBaseDir(configuredDir?: string): string {
  const defaultBase = path.resolve(process.cwd(), '.sike-data', 'storage');
  const raw = (configuredDir || '').trim();
  if (!raw) return defaultBase;
  if (raw.includes('\0')) {
    throw new ApiError(400, 'BAD_REQUEST', 'Storage directory contains invalid characters.');
  }
  if (path.isAbsolute(raw)) {
    return path.resolve(raw);
  }
  const projectDataDir = path.resolve(process.cwd(), '.sike-data');
  const resolved = path.resolve(projectDataDir, raw);
  if (!resolved.startsWith(projectDataDir + path.sep)) {
    throw new ApiError(400, 'BAD_REQUEST', 'Relative SIKE_STORAGE_DIR escapes the data directory.');
  }
  return resolved;
}

export class LocalStorageAdapter implements StorageAdapter {
  readonly provider = 'local';
  private readonly baseDir: string;

  constructor(configuredDir?: string) {
    this.baseDir = resolveBaseDir(configuredDir);
  }

  private resolveObjectPath(rawKey: string): { key: string; fullPath: string } {
    let key: string;
    try {
      key = normalizeStorageKey(rawKey);
    } catch {
      throw new ApiError(400, 'VALIDATION_ERROR', 'Invalid storage object key.');
    }
    const fullPath = path.resolve(this.baseDir, key);
    if (!fullPath.startsWith(this.baseDir + path.sep)) {
      throw new ApiError(400, 'VALIDATION_ERROR', 'Storage key escapes base directory.');
    }
    return { key, fullPath };
  }

  private metaPathFor(fullPath: string): string {
    return `${fullPath}.meta.json`;
  }

  async put(
    rawKey: string,
    content: string,
    contentType = 'application/octet-stream'
  ): Promise<StoredObjectMeta> {
    const { key, fullPath } = this.resolveObjectPath(rawKey);
    const parent = path.dirname(fullPath);
    if (!fs.existsSync(parent)) {
      fs.mkdirSync(parent, { recursive: true, mode: 0o700 });
    }

    const tmpFile = `${fullPath}.${crypto.randomBytes(6).toString('hex')}.tmp`;
    fs.writeFileSync(tmpFile, content, { encoding: 'utf8', mode: 0o600 });
    fs.renameSync(tmpFile, fullPath);

    const meta: StoredObjectMeta = {
      key,
      sizeBytes: Buffer.byteLength(content, 'utf8'),
      contentType,
      updatedAt: new Date().toISOString(),
    };

    const tmpMeta = `${this.metaPathFor(fullPath)}.${crypto.randomBytes(6).toString('hex')}.tmp`;
    fs.writeFileSync(tmpMeta, JSON.stringify(meta), { encoding: 'utf8', mode: 0o600 });
    fs.renameSync(tmpMeta, this.metaPathFor(fullPath));

    return meta;
  }

  async get(rawKey: string): Promise<StoredObject | null> {
    const { key, fullPath } = this.resolveObjectPath(rawKey);
    if (!fs.existsSync(fullPath)) return null;

    const content = fs.readFileSync(fullPath, 'utf8');
    const stat = fs.statSync(fullPath);
    let contentType = 'application/octet-stream';
    let updatedAt = stat.mtime.toISOString();

    const metaFile = this.metaPathFor(fullPath);
    if (fs.existsSync(metaFile)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(metaFile, 'utf8')) as Partial<StoredObjectMeta>;
        if (typeof parsed.contentType === 'string') contentType = parsed.contentType;
        if (typeof parsed.updatedAt === 'string') updatedAt = parsed.updatedAt;
      } catch {
        // Fallback to stat metadata
      }
    }

    return {
      key,
      content,
      sizeBytes: stat.size,
      contentType,
      updatedAt,
    };
  }

  private walk(dir: string, results: StoredObjectMeta[], prefix: string): void {
    if (!fs.existsSync(dir)) return;
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        this.walk(fullPath, results, prefix);
      } else if (entry.isFile() && !entry.name.endsWith('.meta.json') && !entry.name.endsWith('.tmp')) {
        const relKey = path.relative(this.baseDir, fullPath).split(path.sep).join('/');
        if (prefix && !relKey.startsWith(prefix)) continue;
        const stat = fs.statSync(fullPath);
        let contentType = 'application/octet-stream';
        let updatedAt = stat.mtime.toISOString();
        const metaFile = this.metaPathFor(fullPath);
        if (fs.existsSync(metaFile)) {
          try {
            const parsed = JSON.parse(fs.readFileSync(metaFile, 'utf8')) as Partial<StoredObjectMeta>;
            if (typeof parsed.contentType === 'string') contentType = parsed.contentType;
            if (typeof parsed.updatedAt === 'string') updatedAt = parsed.updatedAt;
          } catch {
            // Fallback to stat metadata
          }
        }
        results.push({ key: relKey, sizeBytes: stat.size, contentType, updatedAt });
      }
    }
  }

  async putBuffer(
    rawKey: string,
    buffer: Buffer,
    contentType = 'application/octet-stream'
  ): Promise<StoredObjectMeta> {
    const { key, fullPath } = this.resolveObjectPath(rawKey);
    const parent = path.dirname(fullPath);
    if (!fs.existsSync(parent)) {
      fs.mkdirSync(parent, { recursive: true, mode: 0o700 });
    }

    const tmpFile = `${fullPath}.${crypto.randomBytes(6).toString('hex')}.tmp`;
    fs.writeFileSync(tmpFile, buffer, { mode: 0o600 });
    fs.renameSync(tmpFile, fullPath);

    const meta: StoredObjectMeta = {
      key,
      sizeBytes: buffer.byteLength,
      contentType,
      updatedAt: new Date().toISOString(),
    };

    const tmpMeta = `${this.metaPathFor(fullPath)}.${crypto.randomBytes(6).toString('hex')}.tmp`;
    fs.writeFileSync(tmpMeta, JSON.stringify(meta), { encoding: 'utf8', mode: 0o600 });
    fs.renameSync(tmpMeta, this.metaPathFor(fullPath));

    return meta;
  }

  async head(rawKey: string): Promise<StoredObjectMeta | null> {
    const { key, fullPath } = this.resolveObjectPath(rawKey);
    if (!fs.existsSync(fullPath)) return null;
    const stat = fs.statSync(fullPath);
    let contentType = 'application/octet-stream';
    let updatedAt = stat.mtime.toISOString();
    const metaFile = this.metaPathFor(fullPath);
    if (fs.existsSync(metaFile)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(metaFile, 'utf8')) as Partial<StoredObjectMeta>;
        if (typeof parsed.contentType === 'string') contentType = parsed.contentType;
        if (typeof parsed.updatedAt === 'string') updatedAt = parsed.updatedAt;
      } catch {
        // Fallback to stat metadata
      }
    }
    return { key, sizeBytes: stat.size, contentType, updatedAt };
  }

  async getBuffer(rawKey: string): Promise<(StoredObjectMeta & { buffer: Buffer }) | null> {
    const meta = await this.head(rawKey);
    if (!meta) return null;
    const { fullPath } = this.resolveObjectPath(rawKey);
    const buffer = fs.readFileSync(fullPath);
    return { ...meta, buffer };
  }

  async list(prefix = ''): Promise<StoredObjectMeta[]> {
    const items: StoredObjectMeta[] = [];
    this.walk(this.baseDir, items, prefix);
    return items.sort((a, b) => (a.updatedAt > b.updatedAt ? -1 : 1));
  }

  async delete(rawKey: string): Promise<boolean> {
    const { fullPath } = this.resolveObjectPath(rawKey);
    if (!fs.existsSync(fullPath)) return false;
    fs.unlinkSync(fullPath);
    const metaFile = this.metaPathFor(fullPath);
    if (fs.existsSync(metaFile)) {
      fs.unlinkSync(metaFile);
    }
    return true;
  }

  async healthCheck(): Promise<StorageHealth> {
    const start = Date.now();
    const isEphemeral = process.env.VERCEL === '1' || Boolean(process.env.AWS_LAMBDA_FUNCTION_NAME);
    try {
      if (!fs.existsSync(this.baseDir)) {
        fs.mkdirSync(this.baseDir, { recursive: true, mode: 0o700 });
      }
      fs.accessSync(this.baseDir, fs.constants.R_OK | fs.constants.W_OK);
      return {
        ok: true,
        provider: this.provider,
        latencyMs: Date.now() - start,
        durable: !isEphemeral,
        ...(isEphemeral
          ? { warning: 'Local filesystem is ephemeral on serverless platforms. Configure S3/R2.' }
          : {}),
      };
    } catch {
      return {
        ok: false,
        provider: this.provider,
        latencyMs: Date.now() - start,
        durable: false,
      };
    }
  }
}
