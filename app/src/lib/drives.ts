import { existsSync, readFileSync } from "node:fs";
import { statfs } from "node:fs/promises";
import path from "node:path";

// The Pi's disks. Paths are mount points inside the app container (docker-compose maps the host's drives there):
//   boot   the SD card / NVMe the system runs from
//   a      Drive A: Seagate 1 TB 2.5" HDD (salvaged laptop drive, so its health is watched closely)
//   b      Drive B: Seagate 2 TB portable, USB 3.0
// A drive counts as connected only if its marker file exists: an unplugged drive leaves an empty mount folder,
// which must not be mistaken for an empty drive. Health (SMART, temperature) comes from the host: a timer on the
// Pi runs smartctl and writes /host-stats/smart-<id>.json (see DATA_STORAGE.md); the app needs no disk access.
export type DriveId = "boot" | "a" | "b";
export const MARKER = ".pi-dashboard-drive";
export const WARN_PCT = 85;
export const CRITICAL_PCT = 95;

export const DRIVES: { id: DriveId; label: string; path: string }[] = [
  { id: "boot", label: "Boot disk", path: process.env.BOOT_PATH || "/" },
  { id: "a", label: "Drive A · 1 TB HDD", path: process.env.DRIVE_A_PATH || "/drives/a" },
  { id: "b", label: "Drive B · 2 TB portable", path: process.env.DRIVE_B_PATH || "/drives/b" },
];
const HOST_STATS = process.env.HOST_STATS_PATH || "/host-stats";

export type Smart = { ok: boolean; temperatureC: number | null; errors: string[]; checkedAt: string | null; model?: string };
export type DriveStatus = {
  id: DriveId; label: string; path: string; connected: boolean;
  total: number; free: number; used: number; percent: number; level: "ok" | "warning" | "critical";
  smart: Smart | null; // null = no reading from the host yet
};

export function isConnected(id: DriveId) {
  const d = DRIVES.find((x) => x.id === id)!;
  return id === "boot" ? true : existsSync(path.join(d.path, MARKER));
}

export function readSmart(id: DriveId): Smart | null {
  try { return JSON.parse(readFileSync(path.join(HOST_STATS, `smart-${id}.json`), "utf8")) as Smart; } catch { return null; }
}

export const levelFor = (percent: number): DriveStatus["level"] => (percent >= CRITICAL_PCT ? "critical" : percent >= WARN_PCT ? "warning" : "ok");

export async function driveStatus(id: DriveId): Promise<DriveStatus> {
  const d = DRIVES.find((x) => x.id === id)!;
  const base = { id, label: d.label, path: d.path, smart: readSmart(id) };
  if (!isConnected(id)) return { ...base, connected: false, total: 0, free: 0, used: 0, percent: 0, level: "ok" };
  const s = await statfs(d.path);
  const total = s.blocks * s.bsize, free = s.bavail * s.bsize, used = total - s.bfree * s.bsize;
  const percent = total ? Math.round((used / total) * 1000) / 10 : 0;
  return { ...base, connected: true, total, free, used, percent, level: levelFor(percent) };
}

export const allDrives = () => Promise.all(DRIVES.map((d) => driveStatus(d.id)));

// Backups always go to another drive: A -> B, B -> A. Boot-disk data goes to B (the larger one), or to A while B
// isn't plugged in (e.g. a Pi with one HDD: live data on the NVMe, backups on the HDD).
export const backupTargetFor = (source: DriveId, bConnected = isConnected("b")): DriveId =>
  source === "b" ? "a" : source === "a" ? "b" : bConnected ? "b" : "a";
