import { readFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { json, storageUser } from "@/lib/storage/guard";

const HOST_STATS = process.env.HOST_STATS_PATH || "/host-stats";

// GET /api/storage/system -> CPU temperature, memory, uptime and load (polled every few seconds by the page), plus
// whether the Pi boots from an SD card (host-stats/system.json, written by scripts/host/pi-host-stats.sh).
export async function GET() {
  const auth = await storageUser();
  if (auth.error) return auth.error;
  const [temp, meminfo, host] = await Promise.all([
    readFile("/sys/class/thermal/thermal_zone0/temp", "utf8").then((t) => Math.round(Number(t) / 100) / 10, () => null),
    readFile("/proc/meminfo", "utf8").catch(() => ""),
    readFile(path.join(HOST_STATS, "system.json"), "utf8").then((t) => JSON.parse(t) as { bootDevice?: string; bootKind?: string; checkedAt?: string }, () => null),
  ]);
  const kb = (key: string) => Number(new RegExp(`^${key}:\s+(\d+)`, "m").exec(meminfo)?.[1] ?? 0) * 1024;
  const total = kb("MemTotal") || os.totalmem(), available = kb("MemAvailable") || os.freemem();
  return json({
    cpuTempC: temp,
    memory: { total, used: total - available, percent: Math.round(((total - available) / total) * 100) },
    uptimeSeconds: Math.round(os.uptime()),
    load: os.loadavg().map((l) => Math.round(l * 100) / 100),
    cpus: os.cpus().length,
    appMemory: process.memoryUsage().rss,
    boot: host ? { device: host.bootDevice ?? null, kind: host.bootKind ?? null, checkedAt: host.checkedAt ?? null } : null,
  });
}
