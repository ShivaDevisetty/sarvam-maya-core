import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { audit } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { getSettings } from "@/lib/storage/settings";
import { emptyTrash } from "@/lib/storage/trash";

export const runtime = "nodejs";
export const maxDuration = 300;

// GET /api/cron/daily -> Vercel Cron calls this once a day (app/vercel.json) with "Authorization: Bearer
// <CRON_SECRET>". No one signs in here, so the secret is the only check: without CRON_SECRET set, it refuses everyone.
// Empties files trashed more than trashDays ago and drops failed sign-ins older than a day (the rate limit needs 15 min).
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const given = Buffer.from(request.headers.get("authorization") ?? "");
  const wanted = Buffer.from(`Bearer ${secret}`);
  if (!secret || given.length !== wanted.length || !timingSafeEqual(given, wanted)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const days = (await getSettings()).trashDays;
  const emptied = await emptyTrash({ olderThan: new Date(Date.now() - days * 86_400_000) });
  if (emptied) await audit(null, "data-storage", "trash.auto-empty", null, { count: emptied, days });
  const { count: attempts } = await prisma.loginAttempt.deleteMany({ where: { createdAt: { lt: new Date(Date.now() - 86_400_000) } } });
  // Every run leaves a row, so Settings › System Telemetry can tell a cron that stopped from one with nothing to do.
  await audit(null, "system", "cron.daily", null, { emptied, attempts });
  return NextResponse.json({ emptied, attempts });
}
