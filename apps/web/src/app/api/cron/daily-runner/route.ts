import { NextResponse } from "next/server";
import { cronAuthorized, runDaily, runRecurring } from "@/lib/cron";

export const runtime = "nodejs";
export const maxDuration = 300;

// GET /api/cron/daily-runner -> the one Vercel Cron (apps/web/vercel.json, 08:00 UTC), with "Authorization: Bearer
// <CRON_SECRET>". Runs the renewal push notices, then the daily cleanup (lib/cron.ts). A job that fails doesn't stop
// the next; the response is 500 if either failed, so Vercel's cron log shows it.
export async function GET(request: Request) {
  if (!cronAuthorized(request)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const run = async <T,>(job: () => Promise<T>) => job().then((result) => ({ ok: true as const, result }), (e: unknown) => ({ ok: false as const, error: e instanceof Error ? e.message : String(e) }));
  const recurring = await run(runRecurring);
  const daily = await run(runDaily);
  return NextResponse.json({ recurring, daily, timestamp: new Date().toISOString() }, { status: recurring.ok && daily.ok ? 200 : 500 });
}
