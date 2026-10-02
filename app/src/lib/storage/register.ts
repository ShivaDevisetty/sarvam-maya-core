// Registers background job types and scheduled tasks. Imported once from instrumentation.ts.
// Each Data & Storage / Vault section adds its own lines here.
import { prisma } from "@/lib/prisma";
import { registerJob, startJob } from "@/lib/jobs";
import { registerTask } from "@/lib/scheduler";
import { thumbFor, THUMBABLE } from "@/lib/storage/thumbs";
import { lastDue, runBackup, runRestore, TZ, type Part } from "@/lib/storage/backup";
import { getSettings } from "@/lib/storage/settings";
import { emptyTrash } from "@/lib/storage/trash";
import { applyImport, runExport, sweepTransfers } from "@/lib/storage/exportImport";
import { hashFile } from "@/lib/storage/backends";
import { audit } from "@/lib/audit";
import { Bw } from "@/lib/vault/bw";
import { isIdle, lockVault } from "@/lib/vault/session";

// Vault: lock after 10 minutes without use, and lock any bw serve left unlocked with no record here (after a
// dashboard restart nobody is tracking its idle time).
registerTask("vault-idle-lock", async () => {
  if (!isIdle()) return;
  if ((await Bw.shared().status().then((s) => s.status, () => null)) === "unlocked") await lockVault(null, "idle");
});

// Uploads: make the thumbnails that are missing (photos from before thumbnails were on, or after a cache clear).
registerJob("thumbnails", async ({ progress }) => {
  const photos = (await prisma.fileRecord.findMany({ where: { thumbPath: null, deletedAt: null }, select: { id: true, fileName: true } })).filter((f) => THUMBABLE.test(f.fileName));
  let made = 0;
  for (const [i, f] of photos.entries()) {
    const file = await prisma.fileRecord.findUnique({ where: { id: f.id } });
    if (file && (await thumbFor(file).catch(() => null))) made++;
    await progress(((i + 1) / photos.length) * 100, `${i + 1} of ${photos.length} photos`);
  }
  return { made, total: photos.length };
}, "cpu");

// Backup & restore (lane "disk": never two at once). See lib/storage/backup.ts.
registerJob("backup", (ctx) => runBackup(ctx, (ctx.params.trigger as "scheduled" | "manual") ?? "manual", (ctx.params.startedBy as string) ?? null));
registerJob("restore", (ctx) => runRestore(ctx, String(ctx.params.runId), ctx.params.parts as Part[], String(ctx.params.userId)));

// Scheduled backups: once per due time (daily or weekly at backupTime, DASHBOARD_TZ). If the Pi was off at that
// moment, the backup runs as soon as it is back on.
registerTask("backup-schedule", async () => {
  const due = lastDue(await getSettings(), new Date(), TZ);
  if (!due) return;
  if (await prisma.backupRun.findFirst({ where: { startedAt: { gte: due }, trigger: { in: ["scheduled", "manual"] } } })) return;
  if (await prisma.job.findFirst({ where: { type: { in: ["backup", "restore"] }, status: { in: ["queued", "running"] } } })) return;
  await startJob("backup", { trigger: "scheduled", startedBy: null }, null);
});

// Cleanup: identical files, found by size then SHA-256 (hashes are kept on the file for the next scan).
registerJob("scan.duplicates", async ({ progress }) => {
  const files = await prisma.fileRecord.findMany({ where: { deletedAt: null, sizeBytes: { gt: 0 }, NOT: { providerPath: { startsWith: "vault:" } } }, orderBy: { createdAt: "asc" } });
  const bySize = new Map<number, typeof files>();
  for (const f of files) bySize.set(f.sizeBytes, [...(bySize.get(f.sizeBytes) ?? []), f]);
  const candidates = [...bySize.values()].filter((g) => g.length > 1).flat(); // a unique size can't be a duplicate
  for (const [i, f] of candidates.entries()) {
    if (!f.sha256) f.sha256 = await hashFile(f).then(async (h) => (await prisma.fileRecord.update({ where: { id: f.id }, data: { sha256: h } })).sha256, () => null);
    await progress(((i + 1) / Math.max(1, candidates.length)) * 100, `Checked ${i + 1} of ${candidates.length} files`);
  }
  const byHash = new Map<string, typeof files>();
  for (const f of candidates) if (f.sha256) byHash.set(f.sha256, [...(byHash.get(f.sha256) ?? []), f]);
  const groups = [...byHash.values()].filter((g) => g.length > 1).map((g) => ({ size: g[0].sizeBytes, files: g.map((f) => ({ id: f.id, fileName: f.fileName, folder: f.folder, createdAt: f.createdAt })) }));
  return { groups, scanned: files.length, wasted: groups.reduce((n, g) => n + g.size * (g.files.length - 1), 0) };
}, "cpu");

// Trash: empty files trashed more than trashDays ago (checked hourly).
let lastTrashSweep = 0;
registerTask("trash-auto-empty", async () => {
  if (Date.now() - lastTrashSweep < 3_600_000) return;
  lastTrashSweep = Date.now();
  const days = (await getSettings()).trashDays;
  const n = await emptyTrash({ olderThan: new Date(Date.now() - days * 86_400_000) });
  if (n) await audit(null, "data-storage", "trash.auto-empty", null, { count: n, days });
});

// Export & import (zip files under the cache, removed after a day).
registerJob("export", (ctx) => runExport(ctx, ctx.params.includeFiles === true));
registerJob("import", (ctx) => applyImport(ctx, String(ctx.params.zip), String(ctx.params.ownerId)));
registerTask("transfer-sweep", () => sweepTransfers());
