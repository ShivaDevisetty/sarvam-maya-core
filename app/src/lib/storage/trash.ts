import type { FileRecord } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { removeBytes } from "./backends";

// Trash bin: deleting a file only sets deletedAt; the bytes stay until it is restored, deleted for good, or the
// trash is emptied (automatically after trashDays by the daily cron, Settings > Data & Storage > Cleanup).
export const moveToTrash = (ids: string[]) => prisma.fileRecord.updateMany({ where: { id: { in: ids }, deletedAt: null }, data: { deletedAt: new Date() } });
export const restoreFromTrash = (ids: string[]) => prisma.fileRecord.updateMany({ where: { id: { in: ids }, deletedAt: { not: null } }, data: { deletedAt: null } });

// Gone for good: the bytes where they are stored, then the record (its thumbnail goes with it).
export async function purge(file: FileRecord) {
  await removeBytes(file).catch(() => undefined);
  await prisma.fileRecord.delete({ where: { id: file.id } });
}

// Permanently delete trashed files: the given ones, or everything trashed before `olderThan`.
export async function emptyTrash(opts: { ids?: string[]; olderThan?: Date }) {
  const files = await prisma.fileRecord.findMany({ where: { deletedAt: opts.olderThan ? { lt: opts.olderThan } : { not: null }, ...(opts.ids ? { id: { in: opts.ids } } : {}) } });
  for (const f of files) await purge(f);
  return files.length;
}
