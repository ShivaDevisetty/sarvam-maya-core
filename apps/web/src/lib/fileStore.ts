import { prisma } from "@/lib/prisma";
import { extensionOf, kindOf, toStored, type FileKind } from "@/lib/fileKinds";
import { putBytes, type Stored } from "@/lib/storage/backends";
import { getSettings } from "@/lib/storage/settings";
import { makeThumb, THUMBABLE } from "@/lib/storage/thumbs";

// Records uploads. Shared by Files (/api/files, /api/files/uploads) and the modules that keep files there.

// Settings > Data & Storage > Uploads: size limit and allowed types. null = all files are fine.
export async function uploadProblem(files: { name: string; size: number }[]): Promise<string | null> {
  const s = await getSettings();
  const tooBig = files.find((f) => f.size > s.maxUploadMb * 1024 * 1024);
  if (tooBig) return `${tooBig.name} is larger than ${s.maxUploadMb} MB`;
  const allowed = s.allowedTypes ? new Set(s.allowedTypes.split(",")) : null;
  const blocked = allowed && files.find((f) => !allowed.has(extensionOf(f.name)));
  if (blocked) return `.${extensionOf(blocked.name) || "(no extension)"} files aren't allowed (Settings > Data & Storage > Uploads)`;
  return null;
}

// A folder name inside a shelf: plain text, no path characters. null = the shelf root.
export function cleanFolder(value: unknown): string | null | undefined {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value !== "string") return undefined;
  const name = value.trim();
  return name.length > 0 && name.length <= 60 && !/[\\/<>:"|?*\x00-\x1f]|^\.+$/.test(name) ? name : undefined;
}

// `shelf: "DOCUMENT"` keeps a module's upload (an ID photo, a scanned report, a bank logo) on the Documents shelf even
// when it is an image, so module files never mix into the Photos gallery.
export type UploadPlace = { folder?: string | null; identityRecordId?: string | null; shelf?: FileKind };

// The record for bytes that are already stored (locally or in Drive).
export async function recordUpload(userId: string, file: { name: string; type: string; size: number }, stored: Stored, place: UploadPlace = {}) {
  const kind = place.shelf ?? kindOf(file.name, file.type);
  const record = await prisma.fileRecord.create({
    data: { userId, fileName: file.name, category: toStored(kind), provider: stored.provider, providerPath: stored.providerPath, sizeBytes: file.size, mimeType: file.type || "application/octet-stream", folder: place.folder ?? null, identityRecordId: place.identityRecordId ?? null },
  });
  return { ...record, category: kind };
}

// One upload whose bytes came through this server (local storage in development, imports).
export async function saveUpload(userId: string, file: File, place: UploadPlace = {}) {
  const data = Buffer.from(await file.arrayBuffer());
  const stored = await putBytes({ name: file.name, mimeType: file.type || "application/octet-stream", folder: place.folder ?? null }, data, userId);
  const record = await recordUpload(userId, file, stored, place);
  // Thumbnail now, so the Photos grid never waits for it (failures just mean it is made later on demand).
  if ((await getSettings()).thumbnails && THUMBABLE.test(file.name)) await makeThumb(record.id, data).catch(() => undefined);
  return record;
}
