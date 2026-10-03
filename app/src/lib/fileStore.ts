import { randomUUID } from "crypto";
import path from "path";
import type { StorageBackend } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { extensionOf, kindOf, toStored, type FileKind } from "@/lib/fileKinds";
import { isConnected, type DriveId } from "@/lib/drives";
import { putBytes } from "@/lib/storage/backends";
import { defaultsOf, getSettings } from "@/lib/storage/settings";
import { compressImage, makeThumb, THUMBABLE } from "@/lib/storage/thumbs";

// Writes one upload and records it. Shared by Files (/api/files) and Identity proofs. The bytes go to the default
// backend for the file's shelf (Settings > Data & Storage > Storage backends), or the default local folder.
export const storageRoot = process.env.STORAGE_LOCAL_PATH || process.env.LOCAL_STORAGE_PATH || "/data/files";

// Settings > Data & Storage > Uploads: size limit and allowed types. null = all files are fine.
export async function uploadProblem(files: File[]): Promise<string | null> {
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

// The shelf's default backend, unless it is a drive that's unplugged (then the default local folder).
async function backendFor(kind: FileKind): Promise<StorageBackend | null> {
  const id = defaultsOf(await getSettings())[kind];
  const b = id ? await prisma.storageBackend.findUnique({ where: { id } }) : null;
  if (b?.kind === "local" && b.drive && b.drive !== "boot" && !isConnected(b.drive as DriveId)) return null;
  return b;
}

// `shelf: "DOCUMENT"` keeps a module's upload (an ID photo, a scanned report, a bank logo) on the Documents shelf even
// when it is an image, so module files never mix into the Photos gallery.
export async function saveUpload(userId: string, file: File, extra: { folder?: string | null; identityRecordId?: string | null; shelf?: FileKind } = {}) {
  const kind = extra.shelf ?? kindOf(file.name, file.type);
  const safeName = file.name.replace(/[^a-zA-Z0-9._ -]/g, "_");
  const rel = path.join(userId, `${randomUUID()}-${safeName}`);
  const settings = await getSettings();
  let data: Buffer = Buffer.from(await file.arrayBuffer());
  if (settings.compressImages && kind === "PHOTO") data = await compressImage(file.name, data);
  let backend = await backendFor(kind);
  try {
    await putBytes(backend, rel, data);
  } catch (error) {
    if (!backend) throw error;
    // The backend failed (offline, credentials): keep the upload in the default local folder rather than lose it.
    console.warn(`[upload] ${backend.name} failed, saved locally:`, error instanceof Error ? error.message : error);
    backend = null;
    await putBytes(null, rel, data);
  }
  const record = await prisma.fileRecord.create({
    data: { userId, fileName: file.name, category: toStored(kind), providerPath: rel, backendId: backend?.id ?? null, sizeBytes: data.length, mimeType: file.type || "application/octet-stream", folder: extra.folder ?? null, identityRecordId: extra.identityRecordId ?? null },
  });
  // Thumbnail now, so the Photos grid never waits for it (failures just mean it is made later on demand).
  const thumbPath = settings.thumbnails && THUMBABLE.test(file.name) ? await makeThumb(record.id, data).then(() => `thumbs/${record.id}.jpg`, () => null) : null;
  return { ...record, thumbPath, category: kind };
}
