import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import type { FileRecord } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { readBytes } from "./backends";

// Small JPEGs for the Photos grid, so the Pi sends ~30 KB per tile instead of the full photo. Kept in a cache folder
// next to the files (not backed up; "Clear cache and thumbnails" deletes it and they are made again on demand).
export const CACHE_DIR = path.resolve(process.env.STORAGE_LOCAL_PATH || process.env.LOCAL_STORAGE_PATH || "/data/files", ".cache");
export const THUMB_DIR = path.join(CACHE_DIR, "thumbs");
const SIZE = 400;
// Formats sharp reads here (iPhone HEIC needs a codec sharp's prebuilt binary doesn't ship; the grid falls back).
export const THUMBABLE = /\.(jpe?g|jfif|png|webp|gif|avif|tiff?)$/i;
const COMPRESSIBLE = /\.(jpe?g|jfif|png|webp)$/i;

export async function makeThumb(fileId: string, bytes: Buffer) {
  await mkdir(THUMB_DIR, { recursive: true });
  const out = path.join(THUMB_DIR, `${fileId}.jpg`);
  const jpeg = await sharp(bytes, { failOn: "none" }).rotate().resize(SIZE, SIZE, { fit: "inside", withoutEnlargement: true }).jpeg({ quality: 72, mozjpeg: true }).toBuffer();
  await writeFile(out, jpeg);
  await prisma.fileRecord.update({ where: { id: fileId }, data: { thumbPath: `thumbs/${fileId}.jpg` } });
  return jpeg;
}

// The thumbnail for a photo, made now if it doesn't exist yet. null when the file can't have one.
export async function thumbFor(file: FileRecord): Promise<Buffer | null> {
  if (!THUMBABLE.test(file.fileName)) return null;
  const cached = file.thumbPath ? path.resolve(CACHE_DIR, file.thumbPath) : null;
  if (cached?.startsWith(CACHE_DIR + path.sep)) {
    try { return await readFile(cached); } catch { /* cache cleared: make it again */ }
  }
  const backend = file.backendId ? await prisma.storageBackend.findUnique({ where: { id: file.backendId } }) : null;
  return makeThumb(file.id, await readBytes(backend, file.providerPath));
}

// "Compress" on upload: photos larger than 3840 px are scaled down and re-encoded (same format). Kept only if smaller.
export async function compressImage(fileName: string, bytes: Buffer): Promise<Buffer> {
  if (!COMPRESSIBLE.test(fileName)) return bytes;
  try {
    const img = sharp(bytes, { failOn: "none" }).rotate().resize(3840, 3840, { fit: "inside", withoutEnlargement: true });
    const out = /\.png$/i.test(fileName) ? await img.png({ compressionLevel: 9, palette: true }).toBuffer()
      : /\.webp$/i.test(fileName) ? await img.webp({ quality: 80 }).toBuffer()
      : await img.jpeg({ quality: 82, mozjpeg: true }).toBuffer();
    return out.length < bytes.length ? out : bytes;
  } catch {
    return bytes;
  }
}

export async function clearThumbs() {
  await rm(CACHE_DIR, { recursive: true, force: true });
  const { count } = await prisma.fileRecord.updateMany({ where: { thumbPath: { not: null } }, data: { thumbPath: null } });
  return count;
}
