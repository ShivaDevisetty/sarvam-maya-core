import { unlink } from "node:fs/promises";
import path from "node:path";
import type { FileRecord } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { removeBytes } from "./backends";
import { CACHE_DIR } from "./thumbs";

// Trash bin: deleting a file only sets deletedAt; the bytes stay until it is restored, deleted for good, or the
// trash is emptied (automatically after trashDays, Settings > Data & Storage > Cleanup).
export const moveToTrash = (ids: string[]) => prisma.fileRecord.updateMany({ where: { id: { in: ids }, deletedAt: null }, data: { deletedAt: new Date() } });
export const restoreFromTrash = (ids: string[]) => prisma.fileRecord.updateMany({ where: { id: { in: ids }, deletedAt: { not: null } }, data: { deletedAt: null } });

// Gone for good: the bytes on their backend, the thumbnail, a Vault shortcut's mapping, then the record.
export async function purge(file: FileRecord) {
  if (file.providerPath.startsWith("vault:")) await prisma.vaultFile.deleteMany({ where: { shortcutFileId: file.id } });
  else await removeBytes(file.backendId ? await prisma.storageBackend.findUnique({ where: { id: file.backendId } }) : null, file.providerPath).catch(() => undefined);
  if (file.thumbPath) await unlink(path.resolve(CACHE_DIR, file.thumbPath)).catch(() => undefined);
  await prisma.fileRecord.delete({ where: { id: file.id } });
}

// Permanently delete trashed files: the given ones, or everything trashed before `olderThan`.
export async function emptyTrash(opts: { ids?: string[]; olderThan?: Date }) {
  const files = await prisma.fileRecord.findMany({ where: { deletedAt: opts.olderThan ? { lt: opts.olderThan } : { not: null }, ...(opts.ids ? { id: { in: opts.ids } } : {}) } });
  for (const f of files) await purge(f);
  return files.length;
}
