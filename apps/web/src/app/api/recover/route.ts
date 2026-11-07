import bcrypt from "bcryptjs";
import { timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { LOGIN_WINDOW_MS, newPasswordProblem, recoveryKeyReady, tooManyAttempts } from "@/lib/admins";
import { audit } from "@/lib/audit";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

const bad = (error: string, status = 400) => NextResponse.json({ error }, { status });
// Wrong keys are counted under their own name in login_attempts, so they never lock the admin's own sign-in.
const ATTEMPTS = "admin-recovery";

// POST /api/recover { key, password } -> sets a new password on the admin account when `key` matches the
// ADMIN_RECOVERY_KEY setting (Vercel). Public on purpose: it is the way back in when the admin can't sign in
// (docs/deploy.md, section 8a). Without the setting it refuses everyone; wrong keys are rate limited like sign-in.
export async function POST(request: NextRequest) {
  const wanted = process.env.ADMIN_RECOVERY_KEY ?? "";
  if (!recoveryKeyReady(wanted)) return bad("Account recovery isn't set up on this site.", 503);

  const body = await request.json().catch(() => null);
  const key: unknown = body?.key, password: unknown = body?.password;
  if (typeof key !== "string" || typeof password !== "string") return bad("Enter the recovery key and a new password.");

  // The right key always works: it has 32+ characters, so it can't be guessed, and a shared limit would let anyone
  // block the way back in. Wrong keys are limited per IP address (all together when the address is unknown).
  const ip = (request.headers.get("x-forwarded-for") ?? request.headers.get("x-real-ip") ?? "").split(",")[0].trim() || null;
  const given = Buffer.from(key.trim()), expected = Buffer.from(wanted);
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) {
    const since = new Date(Date.now() - LOGIN_WINDOW_MS);
    const tries = await prisma.loginAttempt.count({ where: { email: ATTEMPTS, ...(ip ? { ip } : {}), createdAt: { gte: since } } });
    if (tooManyAttempts(0, tries)) return bad("Too many attempts. Wait 15 minutes and try again.", 429);
    await prisma.loginAttempt.create({ data: { email: ATTEMPTS, ip } });
    return bad("That recovery key isn't right.", 403);
  }

  const problem = newPasswordProblem("", password);
  if (problem) return bad(problem);

  const admin = await prisma.user.findFirst({ where: { role: "ADMIN" }, select: { id: true, email: true } });
  if (!admin) return bad("There is no admin account to recover.", 404);
  await prisma.user.update({
    where: { id: admin.id },
    data: { passwordHash: await bcrypt.hash(password, 12), isActive: true, sessionVersion: { increment: 1 } },
  });
  await prisma.loginAttempt.deleteMany({ where: { email: { in: [admin.email, ATTEMPTS] } } });
  await audit(null, "accounts", "admin.recover", admin.email, { ip });
  return NextResponse.json({ ok: true, email: admin.email });
}
