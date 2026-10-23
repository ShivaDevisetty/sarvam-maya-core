import sharp from "sharp";
import type { FileRecord } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { readBytes } from "./backends";

// Small JPEGs for the Photos grid, so a tile is ~30 KB instead of the full photo. Kept in file_thumbs ("Clear
// thumbnails" empties it and they are made again on demand).
const SIZE = 400;
// Formats sharp reads here (iPhone HEIC needs a codec sharp's prebuilt binary doesn't ship; the grid falls back).
export const THUMBABLE = /\.(jpe?g|jfif|png|webp|gif|avif|tiff?)$/i;

export async function makeThumb(fileId: string, bytes: Buffer) {
  const jpeg = await sharp(bytes, { failOn: "none" }).rotate().resize(SIZE, SIZE, { fit: "inside", withoutEnlargement: true }).jpeg({ quality: 72, mozjpeg: true }).toBuffer();
  await prisma.fileThumb.upsert({ where: { fileId }, create: { fileId, jpeg }, update: { jpeg } });
  return jpeg;
}

// The thumbnail for a photo, made now if it doesn't exist yet. null when the file can't have one.
export async function thumbFor(file: FileRecord): Promise<Buffer | null> {
  if (!THUMBABLE.test(file.fileName)) return null;
  const cached = await prisma.fileThumb.findUnique({ where: { fileId: file.id } });
  if (cached) return Buffer.from(cached.jpeg);
  return makeThumb(file.id, await readBytes(file));
}

export async function clearThumbs() {
  return (await prisma.fileThumb.deleteMany()).count;
}
