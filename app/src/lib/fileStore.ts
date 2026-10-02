import { randomUUID } from "crypto";
import { mkdir, writeFile } from "fs/promises";
import path from "path";
import { prisma } from "@/lib/prisma";
import { kindOf, toStored } from "@/lib/fileKinds";

// Writes one upload to local storage and records it. Shared by Files (/api/files) and Identity proofs.
export const storageRoot = process.env.STORAGE_LOCAL_PATH || process.env.LOCAL_STORAGE_PATH || "/data/files";
export const MAX_UPLOAD_BYTES = 100 * 1024 * 1024;

// A folder name inside a shelf: plain text, no path characters. null = the shelf root.
export function cleanFolder(value: unknown): string | null | undefined {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value !== "string") return undefined;
  const name = value.trim();
  return name.length > 0 && name.length <= 60 && !/[\\/<>:"|?*\x00-\x1f]|^\.+$/.test(name) ? name : undefined;
}

export async function saveUpload(userId: string, file: File, extra: { folder?: string | null; identityRecordId?: string | null } = {}) {
  const userFolder = path.join(storageRoot, userId);
  await mkdir(userFolder, { recursive: true });
  const safeName = file.name.replace(/[^a-zA-Z0-9._ -]/g, "_");
  const storedName = `${randomUUID()}-${safeName}`;
  await writeFile(path.join(userFolder, storedName), Buffer.from(await file.arrayBuffer()));
  const kind = kindOf(file.name, file.type);
  const record = await prisma.fileRecord.create({
    data: { userId, fileName: file.name, category: toStored(kind), providerPath: path.join(userId, storedName), sizeBytes: file.size, mimeType: file.type || "application/octet-stream", folder: extra.folder ?? null, identityRecordId: extra.identityRecordId ?? null },
  });
  return { ...record, category: kind };
}
