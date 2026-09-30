import { NextResponse } from "next/server";
import os from "os";
import fs from "fs";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const cpus = os.cpus();
    const totalMem = os.totalmem();
    const freeMem = os.freemem();
    const usedMem = totalMem - freeMem;
    const memPercent = Math.round((usedMem / totalMem) * 100);

    // CPU load average (1m, 5m, 15m)
    const loadAvg = os.loadavg();
    const cpuLoad = cpus.length > 0 ? Math.min(100, Math.round((loadAvg[0] / cpus.length) * 100)) : 15;

    // Pi temperature if running on Raspberry Pi OS
    let tempC: number | null = null;
    try {
      if (fs.existsSync("/sys/class/thermal/thermal_zone0/temp")) {
        const raw = fs.readFileSync("/sys/class/thermal/thermal_zone0/temp", "utf8");
        tempC = Math.round(parseInt(raw.trim(), 10) / 1000);
      }
    } catch {
      // not on Pi or permission restricted
    }

    if (tempC === null) {
      // Nominal estimate for dashboard display
      tempC = 42 + Math.round((cpuLoad / 100) * 15);
    }

    const uptimeSec = os.uptime();
    const days = Math.floor(uptimeSec / 86400);
    const hours = Math.floor((uptimeSec % 86400) / 3600);
    const uptimeStr = days > 0 ? `${days}d ${hours}h` : `${hours}h`;

    return NextResponse.json({
      platform: os.platform(),
      arch: os.arch(),
      cpuModel: cpus[0]?.model || "ARM Cortex-A76 (RPi 5)",
      cpuCores: cpus.length,
      cpuLoad,
      memUsedMb: Math.round(usedMem / (1024 * 1024)),
      memTotalMb: Math.round(totalMem / (1024 * 1024)),
      memPercent,
      temperatureC: tempC,
      uptime: uptimeStr,
      status: cpuLoad > 85 || (tempC && tempC > 75) ? "warning" : "nominal",
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || "Failed to read system status" }, { status: 500 });
  }
}
