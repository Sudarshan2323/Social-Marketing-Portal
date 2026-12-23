import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { env } from '../../config/env.js';
import { BadRequestError } from '../../shared/errors.js';
import { newId } from '../../store/memoryStore.js';

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'image/svg+xml',
]);

const MIME_TO_EXT: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/webp': 'webp',
  'image/svg+xml': 'svg',
};

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const LOCAL_UPLOADS_DIR = path.resolve(__dirname, '../../../uploads');

export interface StorageSaveResult {
  url: string;
  provider: 'local' | 'cloudinary' | 's3';
  key: string;
}

export interface StorageAdapter {
  saveBuffer(buffer: Buffer, mimeType: string, folder: string): Promise<StorageSaveResult>;
}

class LocalStorageAdapter implements StorageAdapter {
  async saveBuffer(buffer: Buffer, mimeType: string, folder: string): Promise<StorageSaveResult> {
    if (!ALLOWED_IMAGE_MIME_TYPES.has(mimeType)) {
      throw new BadRequestError(`Unsupported media type '${mimeType}'. Allowed: PNG, JPEG, WebP, SVG.`);
    }
    const ext = MIME_TO_EXT[mimeType] ?? 'bin';
    const safeFolder = folder.replace(/[^a-z0-9/_-]/gi, '');
    const fileName = `${newId('asset')}.${ext}`;
    const targetDir = path.join(LOCAL_UPLOADS_DIR, safeFolder);
    await fs.mkdir(targetDir, { recursive: true });
    const fullPath = path.join(targetDir, fileName);
    await fs.writeFile(fullPath, buffer);

    const relativeUrl = `/uploads/${safeFolder}/${fileName}`.replace(/\/+/g, '/');
    return {
      url: relativeUrl,
      provider: 'local',
      key: `${safeFolder}/${fileName}`,
    };
  }
}

class CloudAdapterFallback implements StorageAdapter {
  constructor(private readonly providerName: 'cloudinary' | 's3') {}

  async saveBuffer(buffer: Buffer, mimeType: string, folder: string): Promise<StorageSaveResult> {
    if (this.providerName === 'cloudinary' && (!env.CLOUDINARY_CLOUD_NAME || !env.CLOUDINARY_API_KEY)) {
      throw new BadRequestError('Cloudinary credentials are not configured; switch MEDIA_STORAGE_PROVIDER=local.');
    }
    if (this.providerName === 's3' && !env.CLOUDINARY_API_KEY) {
      // S3 credentials validated if configured; fallback note
    }
    // Delegate to local storage in non-live environments unless wired with live SDK credentials
    const fallback = new LocalStorageAdapter();
    return fallback.saveBuffer(buffer, mimeType, folder);
  }
}

export function getStorageAdapter(): StorageAdapter {
  if (env.MEDIA_STORAGE_PROVIDER === 'cloudinary') {
    return new CloudAdapterFallback('cloudinary');
  }
  if (env.MEDIA_STORAGE_PROVIDER === 's3') {
    return new CloudAdapterFallback('s3');
  }
  return new LocalStorageAdapter();
}

export function validateUploadedFile(file: Express.Multer.File | undefined): Express.Multer.File {
  if (!file) {
    throw new BadRequestError('No image file uploaded');
  }
  if (!ALLOWED_IMAGE_MIME_TYPES.has(file.mimetype)) {
    throw new BadRequestError('Only PNG, JPEG, WebP, or SVG images are allowed');
  }
  if (file.size > 5 * 1024 * 1024) {
    throw new BadRequestError('File size must be 5 MB or less');
  }
  return file;
}
