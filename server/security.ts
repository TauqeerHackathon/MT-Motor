import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type { Request, Response, NextFunction } from 'express';
import type { MediaFolder } from '../src/types/domain';

const SCRYPT_KEY_LEN = 64;

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, SCRYPT_KEY_LEN).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const derived = crypto.scryptSync(password, salt, SCRYPT_KEY_LEN);
  const expected = Buffer.from(keyHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

export function generateSecureToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString('hex');
}

export function sha256Hex(input: Buffer | string): string {
  return crypto.createHash('sha256').update(input).digest('hex');
}

export function sanitizeString(val: unknown, maxLength = 500): string {
  if (typeof val !== 'string') return '';
  return val
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim()
    .slice(0, maxLength);
}

export function sanitizeOptionalString(val: unknown, maxLength = 500): string | null {
  const cleaned = sanitizeString(val, maxLength);
  return cleaned.length > 0 ? cleaned : null;
}

export function isValidPhone(phone: string): boolean {
  const digits = phone.replace(/[^0-9]/g, '');
  return digits.length >= 10 && digits.length <= 13;
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) && email.length <= 180;
}

// In-memory sliding window rate limiter
export function createRateLimiter(maxRequests: number, windowMs: number) {
  const buckets = new Map<string, number[]>();
  return (req: Request, res: Response, next: NextFunction) => {
    const ip =
      (typeof req.headers['x-forwarded-for'] === 'string'
        ? req.headers['x-forwarded-for'].split(',')[0].trim()
        : req.ip) || 'unknown';
    const now = Date.now();
    const history = (buckets.get(ip) || []).filter((ts) => now - ts < windowMs);
    if (history.length >= maxRequests) {
      res.status(429).json({
        error: 'Too many requests. Please wait a moment before trying again.',
      });
      return;
    }
    history.push(now);
    buckets.set(ip, history);
    next();
  };
}

export function securityHeadersMiddleware(_req: Request, res: Response, next: NextFunction) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  next();
}

const ALLOWED_MEDIA_FOLDERS = new Set<MediaFolder>([
  'branding',
  'vehicles',
  'showroom',
  'banners',
  'videos',
  'social',
  'private-documents',
]);

const ALLOWED_UPLOAD_TYPES: Record<string, { ext: string; magicCheck: (buf: Buffer) => boolean }> = {
  'image/jpeg': {
    ext: '.jpg',
    magicCheck: (buf) => buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff,
  },
  'image/png': {
    ext: '.png',
    magicCheck: (buf) =>
      buf.length >= 8 &&
      buf[0] === 0x89 &&
      buf[1] === 0x50 &&
      buf[2] === 0x4e &&
      buf[3] === 0x47,
  },
  'image/webp': {
    ext: '.webp',
    magicCheck: (buf) =>
      buf.length >= 12 &&
      buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buf.subarray(8, 12).toString('ascii') === 'WEBP',
  },
  'video/mp4': {
    ext: '.mp4',
    magicCheck: (buf) => buf.length >= 8 && buf.subarray(4, 8).toString('ascii') === 'ftyp',
  },
  'video/webm': {
    ext: '.webm',
    magicCheck: (buf) =>
      buf.length >= 4 &&
      buf[0] === 0x1a &&
      buf[1] === 0x45 &&
      buf[2] === 0xdf &&
      buf[3] === 0xa3,
  },
};

export const MAX_UPLOAD_BYTES = 8 * 1024 * 1024; // 8 MB

export function validateAndSaveBase64Upload(params: {
  uploadsRoot: string;
  folder: string;
  mimeType: string;
  base64Data: string;
}): {
  ok: true;
  folder: MediaFolder;
  filename: string;
  storagePath: string;
  publicUrl: string | null;
  sizeBytes: number;
  checksum: string;
} | {
  ok: false;
  error: string;
} {
  if (!ALLOWED_MEDIA_FOLDERS.has(params.folder as MediaFolder)) {
    return { ok: false, error: 'Invalid target media folder.' };
  }
  const folder = params.folder as MediaFolder;
  const spec = ALLOWED_UPLOAD_TYPES[params.mimeType];
  if (!spec) {
    return {
      ok: false,
      error: 'Unsupported file type. Allowed formats: JPEG, PNG, WebP, MP4, WebM.',
    };
  }

  const rawBase64 = params.base64Data.includes(',')
    ? params.base64Data.split(',')[1]
    : params.base64Data;

  let buffer: Buffer;
  try {
    buffer = Buffer.from(rawBase64, 'base64');
  } catch {
    return { ok: false, error: 'Malformed file encoding.' };
  }

  if (buffer.length === 0 || buffer.length > MAX_UPLOAD_BYTES) {
    return { ok: false, error: 'File size must be between 1 byte and 8 MB.' };
  }

  if (!spec.magicCheck(buffer)) {
    return {
      ok: false,
      error: 'File content signature does not match the declared media type.',
    };
  }

  const filename = `${Date.now()}-${crypto.randomUUID()}${spec.ext}`;
  const folderDir = path.resolve(params.uploadsRoot, folder);
  if (!folderDir.startsWith(path.resolve(params.uploadsRoot) + path.sep)) {
    return { ok: false, error: 'Invalid upload directory path.' };
  }
  fs.mkdirSync(folderDir, { recursive: true });

  const resolvedFile = path.resolve(folderDir, filename);
  if (!resolvedFile.startsWith(folderDir + path.sep)) {
    return { ok: false, error: 'Unsafe destination path rejected.' };
  }

  fs.writeFileSync(resolvedFile, buffer);

  const storagePath = `${folder}/${filename}`;
  const publicUrl = folder === 'private-documents' ? null : `/uploads/${storagePath}`;
  const checksum = sha256Hex(buffer);

  return {
    ok: true,
    folder,
    filename,
    storagePath,
    publicUrl,
    sizeBytes: buffer.length,
    checksum,
  };
}
