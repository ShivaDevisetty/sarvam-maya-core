import { audit } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { json, storageUser } from "@/lib/storage/guard";
import { getSettings } from "@/lib/storage/settings";
import { emptyTrash, moveToTrash, restoreFromTrash } from "@/lib/storage/trash";

// GET /api/storage/trash -> trashed files and when each is emptied automatically.
export async function GET() {
  const auth = await storageUser();
  if (auth.error) return auth.error;
  const [s, files] = await Promise.all([getSettings(), prisma.fileRecord.findMany({ where: { deletedAt: { not: null } }, orderBy: { deletedAt: "desc" }, select: { id: true, fileName: true, folder: true, sizeBytes: true, deletedAt: true } })]);
  return json({ trashDays: s.trashDays, files: files.map((f) => ({ ...f, purgeAt: new Date(f.deletedAt!.getTime() + s.trashDays * 86_400_000) })) });
}

// POST /api/storage/trash { action: "trash" | "restore" | "delete" | "empty", ids? }
//   trash    move files there (from Find large files / Find duplicates, after confirming)
//   restore  put them back;  delete  remove them for good;  empty  remove everything in the trash for good
export async function POST(request: Request) {
  const auth = await storageUser();
  if (auth.error) return auth.error;
  const body = await request.json().catch(() => ({}));
  const ids = Array.isArray(body.ids) ? body.ids.filter((x: unknown): x is string => typeof x === "string").slice(0, 1000) : [];
  let count = 0;
  if (body.action === "trash") count = (await moveToTrash(ids)).count;
  else if (body.action === "restore") count = (await restoreFromTrash(ids)).count;
  else if (body.action === "delete") count = ids.length ? await emptyTrash({ ids }) : 0;
  else if (body.action === "empty") count = await emptyTrash({});
  else return json({ error: "Unknown action" }, 400);
  await audit(auth.userId, "data-storage", `trash.${body.action}`, null, { count });
  return json({ count });
}
