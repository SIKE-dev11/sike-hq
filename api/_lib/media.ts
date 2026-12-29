import crypto from 'crypto';
import { ApiError } from './errors.ts';

export type MediaCategory = 'video' | 'image' | 'audio' | 'document';

interface MimeRule {
  category: MediaCategory;
  ext: string;
  maxBytes: number;
}

const MB = 1024 * 1024;

// Strict allowlist — blocks active web content (HTML, SVG, JS) and executables.
const ALLOWED_MIME_TYPES: Readonly<Record<string, MimeRule>> = {
  'video/mp4': { category: 'video', ext: 'mp4', maxBytes: 500 * MB },
  'video/webm': { category: 'video', ext: 'webm', maxBytes: 500 * MB },
  'video/quicktime': { category: 'video', ext: 'mov', maxBytes: 500 * MB },
  'image/png': { category: 'image', ext: 'png', maxBytes: 25 * MB },
  'image/jpeg': { category: 'image', ext: 'jpg', maxBytes: 25 * MB },
  'image/webp': { category: 'image', ext: 'webp', maxBytes: 25 * MB },
  'image/gif': { category: 'image', ext: 'gif', maxBytes: 25 * MB },
  'audio/mpeg': { category: 'audio', ext: 'mp3', maxBytes: 50 * MB },
  'audio/wav': { category: 'audio', ext: 'wav', maxBytes: 50 * MB },
  'audio/ogg': { category: 'audio', ext: 'ogg', maxBytes: 50 * MB },
  'application/pdf': { category: 'document', ext: 'pdf', maxBytes: 25 * MB },
  'text/plain': { category: 'document', ext: 'txt', maxBytes: 10 * MB },
  'application/json': { category: 'document', ext: 'json', maxBytes: 10 * MB },
};

export const DIRECT_UPLOAD_MAX_BYTES = 2 * MB;

export function sanitizeDisplayFilename(raw: string): string {
  const base = raw.split(/[\\/]/).pop() || 'file';
  const cleaned = base.replace(/[^a-zA-Z0-9._ -]/g, '').trim().slice(0, 120);
  if (!cleaned) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Filename is required.');
  }
  return cleaned;
}

export function validateMediaUpload(input: {
  filename: string;
  contentType: string;
  sizeBytes: number;
}): {
  displayName: string;
  contentType: string;
  category: MediaCategory;
  ext: string;
  id: string;
  storageKey: string;
} {
  const displayName = sanitizeDisplayFilename(input.filename);
  const contentType = input.contentType.trim().toLowerCase();
  const rule = ALLOWED_MIME_TYPES[contentType];
  if (!rule) {
    throw new ApiError(
      400,
      'VALIDATION_ERROR',
      `Unsupported contentType "${contentType}". Allowed types: ${Object.keys(ALLOWED_MIME_TYPES).join(', ')}.`
    );
  }
  if (!Number.isFinite(input.sizeBytes) || input.sizeBytes <= 0) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'sizeBytes must be a positive number.');
  }
  if (input.sizeBytes > rule.maxBytes) {
    throw new ApiError(
      413,
      'PAYLOAD_TOO_LARGE',
      `File exceeds maximum allowed size (${Math.round(rule.maxBytes / MB)} MB) for ${rule.category}.`
    );
  }

  const now = new Date();
  const monthPrefix = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
  const id = `med_${now.getTime()}_${crypto.randomBytes(4).toString('hex')}`;
  const storageKey = `media/${monthPrefix}/${id}.${rule.ext}`;

  return {
    displayName,
    contentType,
    category: rule.category,
    ext: rule.ext,
    id,
    storageKey,
  };
}
