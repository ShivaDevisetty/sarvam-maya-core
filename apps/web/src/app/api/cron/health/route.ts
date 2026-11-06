import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { cronIsLate } from "@/lib/admins";
import { lastCronRun } from "@/lib/audit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET /api/cron/health -> what .github/workflows/monitor.yml asks every 6 hours, with "Authorization: Bearer
// <CRON_SECRET>" like the crons. 200 when Neon answers and both daily crons ran within 36 hours; 503 otherwise, which
// fails the monitor's run and GitHub emails the owner. Vercel never calls it (it isn't in vercel.json).
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const given = Buffer.from(request.headers.get("authorization") ?? "");
  const wanted = Buffer.from(`Bearer ${secret}`);
  if (!secret || given.length !== wanted.length || !timingSafeEqual(given, wanted)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const [daily, recurring] = await Promise.all([lastCronRun("cron.daily"), lastCronRun("cron.recurring")]);
    const now = Date.now();
    const status = { database: "ok", daily: cronIsLate(daily, now) ? "late" : "ok", recurring: cronIsLate(recurring, now) ? "late" : "ok" };
    return NextResponse.json(status, { status: status.daily === "ok" && status.recurring === "ok" ? 200 : 503 });
  } catch {
    return NextResponse.json({ database: "unreachable" }, { status: 503 });
  }
}
