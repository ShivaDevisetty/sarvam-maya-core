import type { FileRecord } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { removeBytes } from "./backends";

// Trash bin: deleting a file only sets deletedAt; the bytes stay until it is restored, deleted for good, or the
// trash is emptied (automatically after trashDays by the daily cron, Settings > Data & Storage > Cleanup).
export const moveToTrash = (ids: string[]) => prisma.fileRecord.updateMany({ where: { id: { in: ids }, deletedAt: null }, data: { deletedAt: new Date() } });
export const restoreFromTrash = (ids: string[]) => prisma.fileRecord.updateMany({ where: { id: { in: ids }, deletedAt: { not: null } }, data: { deletedAt: null } });

// Gone for good: the bytes where they are stored, then the record (its thumbnail goes with it). If the bytes can't be
// removed (Drive disconnected, a network error), this throws and the record stays, so the file isn't lost track of in
// Drive; a file already missing from Drive counts as removed (driveDelete).
export async function purge(file: FileRecord) {
  await removeBytes(file);
  await prisma.fileRecord.delete({ where: { id: file.id } });
}

// Permanently delete trashed files: the given ones, or everything trashed before `olderThan`, of one account when
// `userId` is given (the daily cron does every account's, each in its own Drive). A file whose bytes can't be removed
// stays in the Trash for the next try; the count is of files actually removed.
export async function emptyTrash(opts: { ids?: string[]; olderThan?: Date; userId?: string }) {
  const files = await prisma.fileRecord.findMany({ where: { deletedAt: opts.olderThan ? { lt: opts.olderThan } : { not: null }, ...(opts.ids ? { id: { in: opts.ids } } : {}), ...(opts.userId ? { userId: opts.userId } : {}) } });
  let removed = 0;
  for (const f of files) {
    try { await purge(f); removed++; } catch { /* kept in the Trash */ }
  }
  return removed;
}
