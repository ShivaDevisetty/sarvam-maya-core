import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { cronIsLate, recoveryKeyReady } from "@/lib/admins";
import { lastCronRun } from "@/lib/audit";
import { fieldKeyAcceptable, fieldKeyStatus } from "@/lib/fieldCrypto";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET /api/cron/health -> what .github/workflows/monitor.yml asks every 6 hours, with "Authorization: Bearer
// <CRON_SECRET>" like the crons (so a 401 means Vercel's CRON_SECRET is missing or differs from GitHub's). 200 when
// Neon answers, the admin account exists and is active, both daily jobs ran within 36 hours, FIELD_ENCRYPTION_KEY is a
// proper key (32 random bytes of base64 in production) and ADMIN_RECOVERY_KEY is set (32+ characters); neither key is
// ever shown. 503 otherwise, which fails the monitor's run and GitHub emails the owner. Vercel never calls it (it isn't
// in vercel.json).
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const given = Buffer.from(request.headers.get("authorization") ?? "");
  const wanted = Buffer.from(`Bearer ${secret}`);
  if (!secret || given.length !== wanted.length || !timingSafeEqual(given, wanted)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const [daily, recurring, admin] = await Promise.all([
      lastCronRun("cron.daily"), lastCronRun("cron.recurring"),
      prisma.user.findFirst({ where: { role: "ADMIN" }, select: { isActive: true } }),
    ]);
    const now = Date.now();
    const status = {
      database: "ok", admin: !admin ? "missing" : admin.isActive ? "ok" : "inactive",
      daily: cronIsLate(daily, now) ? "late" : "ok", recurring: cronIsLate(recurring, now) ? "late" : "ok",
      recoveryKey: recoveryKeyReady(process.env.ADMIN_RECOVERY_KEY) ? "ok" : "missing",
      encryptionKey: fieldKeyStatus(), // production needs "ok" (32 random bytes of base64); "derived" fails there
    };
    const healthy = status.admin === "ok" && status.daily === "ok" && status.recurring === "ok" && status.recoveryKey === "ok" && fieldKeyAcceptable(status.encryptionKey);
    return NextResponse.json(status, { status: healthy ? 200 : 503 });
  } catch {
    return NextResponse.json({ database: "unreachable" }, { status: 503 });
  }
}
