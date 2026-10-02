import { audit } from "@/lib/audit";
import { DRIVES, isConnected } from "@/lib/drives";
import { startJob } from "@/lib/jobs";
import { prisma } from "@/lib/prisma";
import { lastDue, plan, TZ } from "@/lib/storage/backup";
import { json, plain, storageUser } from "@/lib/storage/guard";
import { getSettings } from "@/lib/storage/settings";

// GET /api/storage/backups -> history, what goes where, and the next due time.
export async function GET() {
  const auth = await storageUser();
  if (auth.error) return auth.error;
  const [runs, users, items, settings, active] = await Promise.all([
    prisma.backupRun.findMany({ orderBy: { startedAt: "desc" }, take: 50 }),
    prisma.user.findMany({ select: { id: true, name: true } }),
    plan(),
    getSettings(),
    prisma.job.findFirst({ where: { type: { in: ["backup", "restore"] }, status: { in: ["queued", "running"] } }, orderBy: { createdAt: "desc" } }),
  ]);
  const names = new Map(users.map((u) => [u.id, u.name]));
  const label = (id: string) => DRIVES.find((d) => d.id === id)!.label;
  return json(plain({
    runs: runs.map((r) => ({ ...r, by: r.trigger === "scheduled" ? "Scheduled" : `${names.get(r.startedBy ?? "") ?? "Unknown"}${r.trigger === "pre-restore" ? " (before a restore)" : ""}` })),
    plan: items.map((i) => ({ label: i.label, from: label(i.source), to: label(i.target), targetConnected: isConnected(i.target) })),
    lastDue: lastDue(settings, new Date(), TZ),
    timeZone: TZ,
    activeJobId: active?.id ?? null,
  }));
}

// POST /api/storage/backups -> Back up now.
export async function POST() {
  const auth = await storageUser();
  if (auth.error) return auth.error;
  if (await prisma.job.findFirst({ where: { type: { in: ["backup", "restore"] }, status: { in: ["queued", "running"] } } })) return json({ error: "A backup or restore is already running" }, 409);
  const job = await startJob("backup", { trigger: "manual", startedBy: auth.userId }, auth.userId);
  await audit(auth.userId, "data-storage", "backup.run", null, { jobId: job.id });
  return json({ jobId: job.id }, 202);
}
