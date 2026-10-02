import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { cp, mkdir, readdir, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import type { StorageSettings } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { backupTargetFor, DRIVES, isConnected, type DriveId } from "@/lib/drives";
import type { JobContext } from "@/lib/jobs";
import { rcloneEnvFor, rcloneRepo } from "./backends";
import { getSettings } from "./settings";

// Backups (DATA_STORAGE.md). Each part is backed up to the drive opposite the one it lives on (A -> B, B -> A,
// boot -> B) into a restic repository there: deduplicated, encrypted, with snapshots we can restore. Parts:
//   database  pg_dump of Postgres + every note as Markdown
//   vault     Vaultwarden's SQLite (online .backup), attachments, sends, rsa_key*, config.json
//   files     the local files folder and any drive backends' folders (not cloud backends: already off the Pi)
// The optional cloud copy puts the database and vault (critical data only) into a restic repo on a cloud backend.
// The restic password is derived from FIELD_ENCRYPTION_KEY, which must be kept anyway (see .env.example).

export const PARTS = ["database", "vault", "files"] as const;
export type Part = (typeof PARTS)[number];
const env = process.env;
// Which drive each kind of data lives on (on the Pi: Postgres and the files folder on the boot disk, Vaultwarden on A).
export const SOURCE: Record<"database" | "vault" | "files", DriveId> = {
  database: (env.DB_DRIVE as DriveId) || "boot",
  vault: (env.VW_DATA_DRIVE as DriveId) || "a",
  files: (env.FILES_DRIVE as DriveId) || "boot",
};
const FILES_ROOT = path.resolve(env.STORAGE_LOCAL_PATH || env.LOCAL_STORAGE_PATH || "/data/files");
const VW_DATA = env.VW_DATA_PATH || "/vw-data";
const TAG = "pi-dashboard";

export class TargetOffline extends Error {}

const drive = (id: DriveId) => DRIVES.find((d) => d.id === id)!;
export const backupDir = (target: DriveId) => path.join(drive(target).path, "pi-dashboard-backups");
const repoOf = (target: DriveId) => path.join(backupDir(target), "restic");
const stagingOf = (target: DriveId) => path.join(backupDir(target), "staging");

function resticPassword() {
  if (!env.FIELD_ENCRYPTION_KEY) throw new Error("FIELD_ENCRYPTION_KEY is not set (.env); backups are encrypted with a key derived from it");
  return createHash("sha256").update(`pi-dashboard-backup:${env.FIELD_ENCRYPTION_KEY}`).digest("hex");
}

// ---- processes ----
export function exec(cmd: string, args: string[], extraEnv: Record<string, string> = {}, cwd?: string): Promise<{ code: number; stdout: string; stderr: string }> {
  return new Promise((resolve) => {
    const child = spawn(cmd, args, { env: { ...env, ...extraEnv }, cwd });
    let stdout = "", stderr = "";
    child.stdout.on("data", (d) => { stdout += d; });
    child.stderr.on("data", (d) => { stderr += d; });
    child.on("error", (e) => resolve({ code: -1, stdout, stderr: e.message }));
    child.on("close", (code) => resolve({ code: code ?? -1, stdout, stderr }));
  });
}
const tail = (s: string) => s.trim().split("\n").slice(-2).join(" ").slice(0, 400);
async function must(cmd: string, args: string[], extraEnv: Record<string, string> = {}, what = cmd) {
  const r = await exec(cmd, args, extraEnv);
  if (r.code !== 0) throw new Error(`${what} failed: ${tail(r.stderr || r.stdout)}`);
  return r.stdout;
}

// Prisma's DATABASE_URL may carry ?schema=..., which libpq tools reject.
export const pgUrl = () => (env.DATABASE_URL || "").replace(/\?.*$/, "");

async function resticEnv(repo: string, extra: Record<string, string> = {}) {
  const e = { RESTIC_REPOSITORY: repo, RESTIC_PASSWORD: resticPassword(), RESTIC_CACHE_DIR: "/tmp/restic-cache", ...extra };
  if ((await exec("restic", ["cat", "config"], e)).code !== 0) await must("restic", ["init"], e, "restic init");
  return e;
}

// ---- plan: what goes where ----
export type PlanItem = { target: DriveId; source: DriveId; part: Part; path?: string; label: string };
export async function plan(): Promise<PlanItem[]> {
  const items: PlanItem[] = [
    { part: "database", source: SOURCE.database, target: backupTargetFor(SOURCE.database), label: "Database and notes" },
    { part: "vault", source: SOURCE.vault, target: backupTargetFor(SOURCE.vault), label: "Vault (Vaultwarden)" },
    { part: "files", source: SOURCE.files, target: backupTargetFor(SOURCE.files), path: FILES_ROOT, label: "Files (local folder)" },
  ];
  for (const b of await prisma.storageBackend.findMany({ where: { kind: "local", drive: { in: ["a", "b"] } } })) {
    const d = b.drive as DriveId;
    items.push({ part: "files", source: d, target: backupTargetFor(d), path: path.join(drive(d).path, "pi-dashboard", "files"), label: `Files on ${b.name}` });
  }
  return items;
}

// ---- staging ----
async function stageDatabase(dir: string) {
  await mkdir(path.join(dir, "notes"), { recursive: true });
  await must("pg_dump", ["-Fc", "--no-owner", "--no-privileges", "-f", path.join(dir, "database.dump"), "-d", pgUrl()], {}, "pg_dump");
  // Notes also as plain Markdown, readable without restoring anything.
  const notes = await prisma.note.findMany({ select: { id: true, title: true, content: true, tags: true, updatedAt: true } });
  for (const n of notes) {
    const name = `${(n.title || "untitled").replace(/[^\w .-]+/g, "_").slice(0, 80)}-${n.id.slice(-6)}.md`;
    await writeFile(path.join(dir, "notes", name), `# ${n.title}\n\n${n.tags.length ? `Tags: ${n.tags.join(", ")}\n\n` : ""}${n.content}\n\n_Updated ${n.updatedAt.toISOString()}_\n`);
  }
}

async function stageVault(dir: string) {
  await mkdir(dir, { recursive: true });
  // SQLite's online backup is consistent while Vaultwarden keeps running (copying the file could catch a half write).
  await must("sqlite3", [path.join(VW_DATA, "db.sqlite3"), `.backup '${path.join(dir, "db.sqlite3")}'`], {}, "Vaultwarden database backup");
  for (const entry of await readdir(VW_DATA).catch(() => [] as string[])) {
    if (["attachments", "sends", "config.json"].includes(entry) || entry.startsWith("rsa_key")) await cp(path.join(VW_DATA, entry), path.join(dir, entry), { recursive: true });
  }
}

// ---- backup ----
type Snapshot = { target: DriveId; snapshotId: string; parts: Part[]; paths: string[]; staging: string };
type Sub = (from: number, to: number) => (pct: number, msg?: string) => Promise<void>;
const scale: (ctx: JobContext) => Sub = (ctx) => (from, to) => (pct, msg) => ctx.progress(from + ((to - from) * pct) / 100, msg);

export async function runBackup(ctx: JobContext, trigger: "scheduled" | "manual" | "pre-restore", startedBy: string | null, range: [number, number] = [0, 100]) {
  const settings = await getSettings();
  const run = await prisma.backupRun.create({ data: { trigger, startedBy, jobId: ctx.id } });
  const p = scale(ctx)(...range);
  try {
    const items = await plan();
    const targets = [...new Set(items.map((i) => i.target))];
    const offline = targets.filter((t) => !isConnected(t));
    if (offline.length) throw new TargetOffline(`${offline.map((t) => drive(t).label).join(" and ")} ${offline.length > 1 ? "are" : "is"} disconnected`);

    const snapshots: Snapshot[] = [];
    let added = 0, total = 0, cloud: string | null = null;
    for (const [ti, target] of targets.entries()) {
      const mine = items.filter((i) => i.target === target);
      const stage = stagingOf(target);
      await rm(stage, { recursive: true, force: true });
      const step = (k: number, msg: string) => p(((ti + k / 4) / targets.length) * 100, msg);
      if (mine.some((i) => i.part === "database")) { await step(0, "Dumping the database"); await stageDatabase(path.join(stage, "database")); }
      if (mine.some((i) => i.part === "vault")) { await step(1, "Copying the Vault"); await stageVault(path.join(stage, "vault")); }
      const paths = [...new Set(mine.filter((i) => i.path).map((i) => i.path!))].filter((x) => x !== stage);
      const sources = [...(await stat(stage).then(() => [stage], () => [])), ...paths];
      await step(2, `Writing to ${drive(target).label}`);
      const out = await must("restic", ["backup", "--json", "--tag", TAG, "--tag", `run:${run.id}`, "--exclude", path.join(FILES_ROOT, ".cache"), ...sources], await resticEnv(repoOf(target)), "restic backup");
      const summary = out.split("\n").map((l) => { try { return JSON.parse(l); } catch { return null; } }).find((m) => m?.message_type === "summary");
      if (!summary?.snapshot_id) throw new Error("restic did not report a snapshot");
      added += summary.data_added ?? 0; total += summary.total_bytes_processed ?? 0;
      snapshots.push({ target, snapshotId: summary.snapshot_id, parts: [...new Set(mine.map((i) => i.part))], paths, staging: stage });

      // Encrypted cloud copy of the critical data only (database + notes + vault), from the same staging folder.
      if (settings.cloudBackendId && sources.includes(stage)) {
        await step(3, "Cloud copy");
        cloud = await cloudCopy(settings, stage).then(() => (cloud?.startsWith("failed") ? cloud : "done"), (e) => `failed: ${e instanceof Error ? e.message : e}`.slice(0, 300));
      }
      await rm(stage, { recursive: true, force: true });
      await forget(await resticEnv(repoOf(target)), settings.backupRetention);
    }
    await prisma.backupRun.update({ where: { id: run.id }, data: { status: "done", finishedAt: new Date(), sizeBytes: BigInt(added), totalBytes: BigInt(total), snapshots, cloud } });
    await markPruned(settings.backupRetention);
    await p(100, cloud?.startsWith("failed") ? `Backed up; cloud copy ${cloud}` : "Backup finished");
    return { runId: run.id, added, total, cloud };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    await prisma.backupRun.update({ where: { id: run.id }, data: { status: "failed", finishedAt: new Date(), error: message.slice(0, 500) } });
    if (error instanceof TargetOffline) ctx.pause(message);
    throw error;
  }
}

async function cloudCopy(settings: StorageSettings, stage: string) {
  const b = await prisma.storageBackend.findUnique({ where: { id: settings.cloudBackendId! } });
  if (!b || b.kind === "local") throw new Error("cloud backend missing");
  const e = await resticEnv(rcloneRepo("restic-critical"), await rcloneEnvFor(b));
  await must("restic", ["backup", "--tag", TAG, stage], e, "cloud restic backup");
  await forget(e, settings.backupRetention);
}

async function forget(e: Record<string, string>, keep: number) {
  await must("restic", ["forget", "--tag", TAG, "--keep-last", String(keep), "--prune"], e, "restic forget");
}

// Runs beyond the retention count can't be restored any more (restic dropped their snapshots).
async function markPruned(keep: number) {
  const done = await prisma.backupRun.findMany({ where: { status: "done", pruned: false }, orderBy: { startedAt: "desc" }, select: { id: true } });
  const old = done.slice(keep).map((r) => r.id);
  if (old.length) await prisma.backupRun.updateMany({ where: { id: { in: old } }, data: { pruned: true } });
}

// ---- restore ----
export async function runRestore(ctx: JobContext, runId: string, parts: Part[], userId: string) {
  const run = await prisma.backupRun.findUnique({ where: { id: runId } });
  if (!run || run.status !== "done" || run.pruned) throw new Error("That backup can't be restored");
  const snaps = (run.snapshots ?? []) as Snapshot[];
  const offline = [...new Set(snaps.map((s) => s.target))].filter((t) => !isConnected(t));
  if (offline.length) ctx.pause(`${offline.map((t) => drive(t).label).join(" and ")} disconnected`);

  // 1. A backup of the current state first, so a restore can itself be undone.
  await ctx.progress(1, "Backing up the current state first");
  await runBackup(ctx, "pre-restore", userId, [0, 45]);

  const result: Record<string, unknown> = {};
  for (const s of snaps) {
    const e = await resticEnv(repoOf(s.target));
    const tmp = path.join(backupDir(s.target), "restore-tmp");
    await rm(tmp, { recursive: true, force: true });
    if (parts.includes("vault") && s.parts.includes("vault")) {
      await ctx.progress(55, "Restoring the Vault files");
      await must("restic", ["restore", s.snapshotId, "--target", tmp, "--include", path.join(s.staging, "vault")], e, "restic restore (vault)");
      // Vaultwarden is running and must not have its database swapped underneath it: the files are put next to it
      // and DATA_STORAGE.md explains the swap (stop vaultwarden, replace, start).
      const dest = path.join(VW_DATA, `restore-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-")}`);
      await cp(path.join(tmp, s.staging, "vault"), dest, { recursive: true });
      result.vault = dest;
    }
    if (parts.includes("files") && s.paths.length) {
      await ctx.progress(65, "Restoring files");
      // Files are stored under unique names, so putting them back in place only re-adds what is missing or changed.
      await must("restic", ["restore", s.snapshotId, "--target", "/", ...s.paths.flatMap((x) => ["--include", x])], e, "restic restore (files)");
      result.files = s.paths;
    }
    if (parts.includes("database") && s.parts.includes("database")) {
      await ctx.progress(75, "Restoring the database");
      await must("restic", ["restore", s.snapshotId, "--target", tmp, "--include", path.join(s.staging, "database")], e, "restic restore (database)");
      await restoreDatabase(path.join(tmp, s.staging, "database", "database.dump"));
      result.database = true;
    }
    await rm(tmp, { recursive: true, force: true });
  }
  await ctx.progress(100, "Restore finished");
  return result;
}

// pg_restore in one transaction (all or nothing), then any newer migrations. The backup history, jobs and audit log
// are kept as they are now, so the restore itself (and the backup taken before it) stay on record.
export async function restoreDatabase(dump: string, databaseUrl = pgUrl(), keepHistory = true) {
  const kept = keepHistory ? await Promise.all([prisma.auditLog.findMany(), prisma.backupRun.findMany(), prisma.job.findMany()]) : null;
  await must("pg_restore", ["--clean", "--if-exists", "--no-owner", "--no-privileges", "--single-transaction", "--exit-on-error", "-d", databaseUrl, dump], {}, "pg_restore");
  await must("npx", ["prisma", "migrate", "deploy"], { DATABASE_URL: databaseUrl }, "prisma migrate deploy");
  if (!kept) return;
  await prisma.$disconnect(); // tables were recreated: drop prepared statements from the old ones
  const [logs, runs, jobs] = kept;
  const users = new Set((await prisma.user.findMany({ select: { id: true } })).map((u) => u.id));
  await prisma.$transaction([
    prisma.auditLog.deleteMany(), prisma.backupRun.deleteMany(), prisma.job.deleteMany(),
    prisma.auditLog.createMany({ data: logs.map((l) => ({ ...l, actorId: l.actorId && users.has(l.actorId) ? l.actorId : null, details: l.details ?? undefined })) }),
    prisma.backupRun.createMany({ data: runs.map((r) => ({ ...r, snapshots: r.snapshots ?? undefined })) }),
    prisma.job.createMany({ data: jobs.map((j) => ({ ...j, params: j.params ?? undefined, result: j.result ?? undefined })) }),
  ]);
}

export { lastDue, TZ } from "./schedule";
