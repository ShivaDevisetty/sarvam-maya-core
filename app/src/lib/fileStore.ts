import { randomUUID } from "crypto";
import path from "path";
import type { StorageBackend } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { kindOf, toStored, type FileKind } from "@/lib/fileKinds";
import { isConnected, type DriveId } from "@/lib/drives";
import { putBytes } from "@/lib/storage/backends";
import { defaultsOf, getSettings } from "@/lib/storage/settings";

// Writes one upload and records it. Shared by Files (/api/files) and Identity proofs. The bytes go to the default
// backend for the file's shelf (Settings > Data & Storage > Storage backends), or the default local folder.
export const storageRoot = process.env.STORAGE_LOCAL_PATH || process.env.LOCAL_STORAGE_PATH || "/data/files";
export const MAX_UPLOAD_BYTES = 100 * 1024 * 1024;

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

export async function saveUpload(userId: string, file: File, extra: { folder?: string | null; identityRecordId?: string | null } = {}) {
  const kind = kindOf(file.name, file.type);
  const safeName = file.name.replace(/[^a-zA-Z0-9._ -]/g, "_");
  const rel = path.join(userId, `${randomUUID()}-${safeName}`);
  const data = Buffer.from(await file.arrayBuffer());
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
    data: { userId, fileName: file.name, category: toStored(kind), providerPath: rel, backendId: backend?.id ?? null, sizeBytes: file.size, mimeType: file.type || "application/octet-stream", folder: extra.folder ?? null, identityRecordId: extra.identityRecordId ?? null },
  });
  return { ...record, category: kind };
}
