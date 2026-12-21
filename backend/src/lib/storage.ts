/**
 * Local image storage on a shared volume (API + worker mount the same path).
 * Swap this module for S3 / GCS in multi-host deployments.
 */
import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import multer from 'multer';
import { env } from '../config/env';
import { HttpError } from './http';

export const uploadDir = path.resolve(env.UPLOAD_DIR);
fs.mkdirSync(uploadDir, { recursive: true });

const EXT_BY_MIME: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/heic': 'heic',
  'image/heif': 'heif',
};

export const isSupportedImage = (mime: string): boolean => mime in EXT_BY_MIME;

export function newImageFilename(mime: string): string {
  return `${randomUUID()}.${EXT_BY_MIME[mime] ?? 'jpg'}`;
}

export async function saveImage(buffer: Buffer, mime: string): Promise<string> {
  const filename = newImageFilename(mime);
  await fs.promises.writeFile(path.join(uploadDir, filename), buffer);
  return filename;
}

export async function readImage(filename: string): Promise<Buffer> {
  // basename() prevents path traversal.
  return fs.promises.readFile(path.join(uploadDir, path.basename(filename)));
}

export async function deleteImage(filename?: string | null): Promise<void> {
  if (!filename) return;
  await fs.promises.unlink(path.join(uploadDir, path.basename(filename))).catch(() => undefined);
}

export const imageUrl = (filename?: string | null): string | null =>
  filename ? `/api/uploads/${encodeURIComponent(filename)}` : null;

/** Multer middleware: single `image` field, written straight to disk. */
export const imageUpload = multer({
  storage: multer.diskStorage({
    destination: uploadDir,
    filename: (_req, file, cb) => cb(null, newImageFilename(file.mimetype)),
  }),
  limits: { fileSize: env.MAX_UPLOAD_MB * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => {
    if (isSupportedImage(file.mimetype)) cb(null, true);
    else cb(new HttpError(415, 'Only JPEG, PNG, WEBP or HEIC images are supported', 'UnsupportedMediaType'));
  },
});
