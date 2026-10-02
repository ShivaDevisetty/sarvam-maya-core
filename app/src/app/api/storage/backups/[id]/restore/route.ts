import { audit } from "@/lib/audit";
import { startJob } from "@/lib/jobs";
import { prisma } from "@/lib/prisma";
import { PARTS, type Part } from "@/lib/storage/backup";
import { json, passwordMatches, storageUser } from "@/lib/storage/guard";

// POST /api/storage/backups/:id/restore { password, parts } -> after password re-entry, a background job that backs
// up the current state, then restores the chosen parts of that backup.
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await storageUser();
  if (auth.error) return auth.error;
  const { id } = await params;
  const body = await request.json().catch(() => ({}));
  if (!(await passwordMatches(auth.userId, body.password))) {
    await audit(auth.userId, "data-storage", "restore.denied", id, { reason: "wrong password" });
    return json({ error: "Wrong password" }, 403);
  }
  const parts = (Array.isArray(body.parts) ? body.parts : []).filter((p: unknown): p is Part => PARTS.includes(p as Part));
  if (!parts.length) return json({ error: "Choose what to restore" }, 400);
  const run = await prisma.backupRun.findUnique({ where: { id } });
  if (!run || run.status !== "done" || run.pruned) return json({ error: "That backup can't be restored" }, 409);
  if (await prisma.job.findFirst({ where: { type: { in: ["backup", "restore"] }, status: { in: ["queued", "running"] } } })) return json({ error: "A backup or restore is already running" }, 409);
  const job = await startJob("restore", { runId: id, parts, userId: auth.userId }, auth.userId);
  await audit(auth.userId, "data-storage", "restore.run", id, { parts, from: run.startedAt.toISOString(), jobId: job.id });
  return json({ jobId: job.id }, 202);
}
