import { NextResponse } from "next/server";
import { cronAuthorized, runReminders } from "@/lib/cron";

export const runtime = "nodejs";
export const maxDuration = 300;

// GET /api/cron/reminders -> Cashflow's transaction reminder (lib/txReminder.ts), with "Authorization: Bearer
// <CRON_SECRET>". Called every hour of the evening by .github/workflows/reminders.yml: Vercel's free cron runs once a day.
export async function GET(request: Request) {
  if (!cronAuthorized(request)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    return NextResponse.json({ reminders: await runReminders(), timestamp: new Date().toISOString() });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : String(e) }, { status: 500 });
  }
}
