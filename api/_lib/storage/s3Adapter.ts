import crypto from 'crypto';
import { ApiError } from '../errors.ts';
import { logServerEvent } from '../logger.ts';
import {
  normalizeStorageKey,
  type PresignedUrlOptions,
  type PresignedUrlResult,
  type StorageAdapter,
  type StorageHealth,
  type StoredBinaryObject,
  type StoredObject,
  type StoredObjectMeta,
} from './types.ts';

export interface S3AdapterConfig {
  endpoint?: string;
  region?: string;
  bucket?: string;
  accessKeyId?: string;
  secretAccessKey?: string;
  sessionToken?: string;
  forcePathStyle?: boolean;
  prefix?: string;
}

const EMPTY_PAYLOAD_HASH = crypto.createHash('sha256').update('').digest('hex');

function sha256Hex(data: Buffer | string): string {
  return crypto.createHash('sha256').update(data).digest('hex');
}

function hmacSha256(key: Buffer | string, data: string): Buffer {
  return crypto.createHmac('sha256', key).update(data, 'utf8').digest();
}

function encodeRfc3986(value: string): string {
  return encodeURIComponent(value).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
}

function encodeS3Path(key: string): string {
  return key
    .split('/')
    .map((segment) => encodeRfc3986(segment))
    .join('/');
}

function formatAmzDate(date: Date): { amzDate: string; dateStamp: string } {
  const iso = date.toISOString().replace(/[:-]|\.\d{3}/g, '');
  return { amzDate: iso, dateStamp: iso.slice(0, 8) };
}

function deriveSigningKey(secretAccessKey: string, dateStamp: string, region: string): Buffer {
  const kDate = hmacSha256(`AWS4${secretAccessKey}`, dateStamp);
  const kRegion = hmacSha256(kDate, region);
  const kService = hmacSha256(kRegion, 's3');
  return hmacSha256(kService, 'aws4_request');
}

function decodeXmlEntities(value: string): string {
  return value
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'");
}

function parseListObjectsXml(xml: string, stripPrefix: string): StoredObjectMeta[] {
  const items: StoredObjectMeta[] = [];
  const blockRegex = /<Contents>([\s\S]*?)<\/Contents>/g;
  let match: RegExpExecArray | null;
  while ((match = blockRegex.exec(xml)) !== null) {
    const block = match[1];
    const keyMatch = /<Key>([\s\S]*?)<\/Key>/.exec(block);
    const sizeMatch = /<Size>(\d+)<\/Size>/.exec(block);
    const modMatch = /<LastModified>([\s\S]*?)<\/LastModified>/.exec(block);
    const etagMatch = /<ETag>([\s\S]*?)<\/ETag>/.exec(block);
    if (!keyMatch) continue;
    let key = decodeXmlEntities(keyMatch[1]);
    if (stripPrefix && key.startsWith(stripPrefix)) {
      key = key.slice(stripPrefix.length);
    }
    items.push({
      key,
      sizeBytes: sizeMatch ? Number.parseInt(sizeMatch[1], 10) : 0,
      contentType: 'application/octet-stream',
      updatedAt: modMatch ? decodeXmlEntities(modMatch[1]) : new Date().toISOString(),
      ...(etagMatch ? { etag: decodeXmlEntities(etagMatch[1]).replace(/^"|"$/g, '') } : {}),
    });
  }
  return items.sort((a, b) => (a.updatedAt > b.updatedAt ? -1 : 1));
}

function resolveValidatedConfig(raw: S3AdapterConfig) {
  const bucket = (raw.bucket ?? process.env.S3_BUCKET ?? '').trim();
  const accessKeyId = (raw.accessKeyId ?? process.env.S3_ACCESS_KEY_ID ?? '').trim();
  const secretAccessKey = raw.secretAccessKey ?? process.env.S3_SECRET_ACCESS_KEY ?? '';
  const sessionToken = (raw.sessionToken ?? process.env.S3_SESSION_TOKEN ?? '').trim() || undefined;
  const endpointRaw = (raw.endpoint ?? process.env.S3_ENDPOINT ?? '').trim();
  const region = (raw.region ?? process.env.S3_REGION ?? (endpointRaw ? 'auto' : 'us-east-1')).trim();
  const prefixRaw = (raw.prefix ?? process.env.S3_PREFIX ?? '').trim().replace(/^\/+|\/+$/g, '');
  const prefix = prefixRaw ? `${prefixRaw}/` : '';

  if (!bucket || !accessKeyId || !secretAccessKey) {
    throw new ApiError(
      503,
      'SERVICE_UNAVAILABLE',
      'S3-compatible storage is not configured. Set S3_BUCKET, S3_ACCESS_KEY_ID, and S3_SECRET_ACCESS_KEY.'
    );
  }

  let baseUrl: URL;
  if (endpointRaw) {
    try {
      baseUrl = new URL(endpointRaw);
    } catch {
      throw new ApiError(400, 'BAD_REQUEST', 'Invalid S3_ENDPOINT URL.');
    }
    if (baseUrl.protocol !== 'https:' && baseUrl.protocol !== 'http:') {
      throw new ApiError(400, 'BAD_REQUEST', 'S3_ENDPOINT must use https: or http: protocol.');
    }
  } else {
    baseUrl = new URL(`https://${bucket}.s3.${region}.amazonaws.com`);
  }

  const explicitPathStyle = raw.forcePathStyle ?? process.env.S3_FORCE_PATH_STYLE === 'true';
  const forcePathStyle = endpointRaw ? (raw.forcePathStyle ?? process.env.S3_FORCE_PATH_STYLE !== 'false') : explicitPathStyle;

  return {
    bucket,
    accessKeyId,
    secretAccessKey,
    sessionToken,
    region,
    baseUrl,
    hasCustomEndpoint: Boolean(endpointRaw),
    forcePathStyle,
    prefix,
  };
}

/**
 * Provider-agnostic S3-compatible object storage adapter using pure Node crypto + fetch (AWS SigV4).
 * Works with Cloudflare R2, Backblaze B2, MinIO, AWS S3, Supabase Storage S3, DigitalOcean Spaces,
 * Wasabi, and GCS S3-interop without heavy vendor SDK dependencies.
 */
export class S3CompatibleStorageAdapter implements StorageAdapter {
  readonly provider = 's3';
  private readonly rawConfig: S3AdapterConfig;

  constructor(config: S3AdapterConfig = {}) {
    this.rawConfig = config;
  }

  private getConfig() {
    return resolveValidatedConfig(this.rawConfig);
  }

  private resolveObjectKey(rawKey: string): { logicalKey: string; fullKey: string } {
    let logicalKey: string;
    try {
      logicalKey = normalizeStorageKey(rawKey);
    } catch {
      throw new ApiError(400, 'VALIDATION_ERROR', 'Invalid storage object key.');
    }
    const cfg = this.getConfig();
    return { logicalKey, fullKey: `${cfg.prefix}${logicalKey}` };
  }

  private buildTargetUrl(fullKey: string, queryParams?: Record<string, string>): URL {
    const cfg = this.getConfig();
    const encodedKey = fullKey ? encodeS3Path(fullKey) : '';
    let url: URL;

    if (cfg.hasCustomEndpoint) {
      const origin = cfg.baseUrl.origin;
      const basePath = cfg.baseUrl.pathname.replace(/\/+$/, '');
      if (cfg.forcePathStyle) {
        const pathPart = encodedKey
          ? `${basePath}/${encodeRfc3986(cfg.bucket)}/${encodedKey}`
          : `${basePath}/${encodeRfc3986(cfg.bucket)}`;
        url = new URL(`${origin}${pathPart}`);
      } else {
        const host = `${cfg.bucket}.${cfg.baseUrl.host}`;
        url = new URL(`${cfg.baseUrl.protocol}//${host}${basePath}/${encodedKey}`);
      }
    } else {
      const pathPart = encodedKey ? `/${encodedKey}` : '/';
      url = new URL(`${cfg.baseUrl.origin}${pathPart}`);
    }

    if (queryParams) {
      const sorted = Object.keys(queryParams).sort();
      for (const k of sorted) {
        url.searchParams.set(k, queryParams[k]);
      }
    }
    return url;
  }

  private buildSignedHeaders(
    method: string,
    url: URL,
    payloadHash: string,
    extraHeaders: Record<string, string> = {}
  ): Record<string, string> {
    const cfg = this.getConfig();
    const { amzDate, dateStamp } = formatAmzDate(new Date());

    const headers: Record<string, string> = {
      host: url.host,
      'x-amz-date': amzDate,
      'x-amz-content-sha256': payloadHash,
      ...(cfg.sessionToken ? { 'x-amz-security-token': cfg.sessionToken } : {}),
    };
    for (const [k, v] of Object.entries(extraHeaders)) {
      headers[k.toLowerCase()] = v;
    }

    const sortedHeaderNames = Object.keys(headers).sort();
    const canonicalHeaders = sortedHeaderNames.map((name) => `${name}:${headers[name].trim()}\n`).join('');
    const signedHeaders = sortedHeaderNames.join(';');

    const sortedQuery = Array.from(url.searchParams.entries())
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
      .map(([k, v]) => `${encodeRfc3986(k)}=${encodeRfc3986(v)}`)
      .join('&');

    const canonicalRequest = [
      method.toUpperCase(),
      url.pathname || '/',
      sortedQuery,
      canonicalHeaders,
      signedHeaders,
      payloadHash,
    ].join('\n');

    const scope = `${dateStamp}/${cfg.region}/s3/aws4_request`;
    const stringToSign = ['AWS4-HMAC-SHA256', amzDate, scope, sha256Hex(canonicalRequest)].join('\n');
    const signingKey = deriveSigningKey(cfg.secretAccessKey, dateStamp, cfg.region);
    const signature = crypto.createHmac('sha256', signingKey).update(stringToSign, 'utf8').digest('hex');

    const finalHeaders: Record<string, string> = {};
    for (const [k, v] of Object.entries(headers)) {
      if (k === 'host') continue;
      finalHeaders[k] = v;
    }
    finalHeaders.authorization = `AWS4-HMAC-SHA256 Credential=${cfg.accessKeyId}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;
    return finalHeaders;
  }

  private sanitizeProviderError(operation: string, status: number): ApiError {
    logServerEvent('error', 'storage.s3.request_failed', { operation, status });
    if (status === 403 || status === 401) {
      return new ApiError(503, 'SERVICE_UNAVAILABLE', 'Object storage authentication failed.');
    }
    return new ApiError(503, 'SERVICE_UNAVAILABLE', 'Object storage operation failed.');
  }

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
    const { logicalKey, fullKey } = this.resolveObjectKey(rawKey);
    const url = this.buildTargetUrl(fullKey);
    const payloadHash = sha256Hex(buffer);
    const headers = this.buildSignedHeaders('PUT', url, payloadHash, {
      'content-type': contentType,
      'content-length': String(buffer.byteLength),
    });

    const response = await fetch(url.toString(), {
      method: 'PUT',
      headers,
      body: new Uint8Array(buffer),
    });
    if (!response.ok) {
      throw this.sanitizeProviderError('put', response.status);
    }

    return {
      key: logicalKey,
      sizeBytes: buffer.byteLength,
      contentType,
      updatedAt: new Date().toISOString(),
      etag: response.headers.get('etag')?.replace(/^"|"$/g, '') ?? undefined,
    };
  }

  async head(rawKey: string): Promise<StoredObjectMeta | null> {
    const { logicalKey, fullKey } = this.resolveObjectKey(rawKey);
    const url = this.buildTargetUrl(fullKey);
    const headers = this.buildSignedHeaders('HEAD', url, EMPTY_PAYLOAD_HASH);

    const response = await fetch(url.toString(), { method: 'HEAD', headers });
    if (response.status === 404) return null;
    if (!response.ok) {
      throw this.sanitizeProviderError('head', response.status);
    }

    const sizeHeader = response.headers.get('content-length');
    const modifiedHeader = response.headers.get('last-modified');
    return {
      key: logicalKey,
      sizeBytes: sizeHeader ? Number.parseInt(sizeHeader, 10) : 0,
      contentType: response.headers.get('content-type') || 'application/octet-stream',
      updatedAt: modifiedHeader ? new Date(modifiedHeader).toISOString() : new Date().toISOString(),
      etag: response.headers.get('etag')?.replace(/^"|"$/g, '') ?? undefined,
    };
  }

  async getBuffer(rawKey: string): Promise<StoredBinaryObject | null> {
    const { logicalKey, fullKey } = this.resolveObjectKey(rawKey);
    const url = this.buildTargetUrl(fullKey);
    const headers = this.buildSignedHeaders('GET', url, EMPTY_PAYLOAD_HASH);

    const response = await fetch(url.toString(), { method: 'GET', headers });
    if (response.status === 404) return null;
    if (!response.ok) {
      throw this.sanitizeProviderError('get', response.status);
    }

    const arrayBuf = await response.arrayBuffer();
    const buffer = Buffer.from(arrayBuf);
    const modifiedHeader = response.headers.get('last-modified');
    return {
      key: logicalKey,
      buffer,
      sizeBytes: buffer.byteLength,
      contentType: response.headers.get('content-type') || 'application/octet-stream',
      updatedAt: modifiedHeader ? new Date(modifiedHeader).toISOString() : new Date().toISOString(),
      etag: response.headers.get('etag')?.replace(/^"|"$/g, '') ?? undefined,
    };
  }

  async get(rawKey: string): Promise<StoredObject | null> {
    const obj = await this.getBuffer(rawKey);
    if (!obj) return null;
    return {
      key: obj.key,
      content: obj.buffer.toString('utf8'),
      sizeBytes: obj.sizeBytes,
      contentType: obj.contentType,
      updatedAt: obj.updatedAt,
      etag: obj.etag,
    };
  }

  async list(prefix = ''): Promise<StoredObjectMeta[]> {
    const cfg = this.getConfig();
    const cleanPrefix = prefix.trim().replace(/^\/+/, '');
    const effectivePrefix = `${cfg.prefix}${cleanPrefix}`;
    const url = this.buildTargetUrl('', {
      'list-type': '2',
      'max-keys': '1000',
      ...(effectivePrefix ? { prefix: effectivePrefix } : {}),
    });
    const headers = this.buildSignedHeaders('GET', url, EMPTY_PAYLOAD_HASH);

    const response = await fetch(url.toString(), { method: 'GET', headers });
    if (!response.ok) {
      throw this.sanitizeProviderError('list', response.status);
    }
    const xml = await response.text();
    return parseListObjectsXml(xml, cfg.prefix);
  }

  async delete(rawKey: string): Promise<boolean> {
    const { fullKey } = this.resolveObjectKey(rawKey);
    const url = this.buildTargetUrl(fullKey);
    const headers = this.buildSignedHeaders('DELETE', url, EMPTY_PAYLOAD_HASH);

    const response = await fetch(url.toString(), { method: 'DELETE', headers });
    if (response.status === 404) return false;
    if (!response.ok && response.status !== 204) {
      throw this.sanitizeProviderError('delete', response.status);
    }
    return true;
  }

  async createPresignedUrl(options: PresignedUrlOptions): Promise<PresignedUrlResult> {
    const cfg = this.getConfig();
    const { logicalKey, fullKey } = this.resolveObjectKey(options.key);
    const expires = Math.max(60, Math.min(options.expiresInSeconds ?? 900, 3600));
    const now = new Date();
    const { amzDate, dateStamp } = formatAmzDate(now);
    const scope = `${dateStamp}/${cfg.region}/s3/aws4_request`;

    const headersToSign: Record<string, string> = {};
    const url = this.buildTargetUrl(fullKey);
    headersToSign.host = url.host;
    if (options.method === 'PUT' && options.contentType) {
      headersToSign['content-type'] = options.contentType;
    }

    const sortedHeaderNames = Object.keys(headersToSign).sort();
    const signedHeaders = sortedHeaderNames.join(';');
    const canonicalHeaders = sortedHeaderNames
      .map((name) => `${name}:${headersToSign[name].trim()}\n`)
      .join('');

    const params: Record<string, string> = {
      'X-Amz-Algorithm': 'AWS4-HMAC-SHA256',
      'X-Amz-Credential': `${cfg.accessKeyId}/${scope}`,
      'X-Amz-Date': amzDate,
      'X-Amz-Expires': String(expires),
      'X-Amz-SignedHeaders': signedHeaders,
    };
    if (cfg.sessionToken) {
      params['X-Amz-Security-Token'] = cfg.sessionToken;
    }

    const canonicalQuery = Object.keys(params)
      .sort()
      .map((k) => `${encodeRfc3986(k)}=${encodeRfc3986(params[k])}`)
      .join('&');

    const canonicalRequest = [
      options.method,
      url.pathname || '/',
      canonicalQuery,
      canonicalHeaders,
      signedHeaders,
      'UNSIGNED-PAYLOAD',
    ].join('\n');

    const stringToSign = ['AWS4-HMAC-SHA256', amzDate, scope, sha256Hex(canonicalRequest)].join('\n');
    const signingKey = deriveSigningKey(cfg.secretAccessKey, dateStamp, cfg.region);
    const signature = crypto.createHmac('sha256', signingKey).update(stringToSign, 'utf8').digest('hex');

    const signedUrl = `${url.origin}${url.pathname}?${canonicalQuery}&X-Amz-Signature=${signature}`;
    const responseHeaders: Record<string, string> = {};
    if (options.method === 'PUT' && options.contentType) {
      responseHeaders['Content-Type'] = options.contentType;
    }

    return {
      url: signedUrl,
      method: options.method,
      key: logicalKey,
      expiresAt: new Date(now.getTime() + expires * 1000).toISOString(),
      headers: responseHeaders,
    };
  }

  async healthCheck(): Promise<StorageHealth> {
    const start = Date.now();
    try {
      const cfg = this.getConfig();
      const url = this.buildTargetUrl('', { 'list-type': '2', 'max-keys': '1', ...(cfg.prefix ? { prefix: cfg.prefix } : {}) });
      const headers = this.buildSignedHeaders('GET', url, EMPTY_PAYLOAD_HASH);
      const response = await fetch(url.toString(), { method: 'GET', headers });
      if (!response.ok) {
        return {
          ok: false,
          provider: this.provider,
          latencyMs: Date.now() - start,
          durable: true,
          warning: 'Object storage bucket check failed.',
        };
      }
      return {
        ok: true,
        provider: this.provider,
        latencyMs: Date.now() - start,
        durable: true,
      };
    } catch {
      return {
        ok: false,
        provider: this.provider,
        latencyMs: Date.now() - start,
        durable: true,
        warning: 'Object storage unavailable or unconfigured.',
      };
    }
  }
}
