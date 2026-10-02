import { prisma } from "@/lib/prisma";
import { json, storageUser } from "@/lib/storage/guard";

// GET /api/storage/alerts -> for the Dashboard info bar: the last scheduled backup failed (and nothing has
// succeeded since).
export async function GET() {
  const auth = await storageUser();
  if (auth.error) return auth.error;
  const failed = await prisma.backupRun.findFirst({ where: { trigger: "scheduled", status: "failed" }, orderBy: { startedAt: "desc" } });
  const okSince = failed && (await prisma.backupRun.findFirst({ where: { status: "done", startedAt: { gt: failed.startedAt } } }));
  return json({ alerts: failed && !okSince ? [{ kind: "backup", at: failed.startedAt, text: `Scheduled backup failed: ${failed.error ?? "unknown error"}` }] : [] });
}
