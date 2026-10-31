import bcrypt from "bcryptjs";
import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions, isAuthorizedUser } from "@/lib/auth";
import { LOGIN_WINDOW_MS, newPasswordProblem, tooManyAttempts } from "@/lib/admins";
import { prisma } from "@/lib/prisma";

const bad = (error: string, status = 400) => NextResponse.json({ error }, { status });

// POST /api/user/password { currentPassword, newPassword } -> changes the signed-in account's own password, whichever
// account that is, and signs it out everywhere else. The answer carries the email so this device can sign in again.
export async function POST(request: NextRequest) {
  const session = await getServerSession(authOptions);
  const user = session?.user as { id?: string; role?: string } | undefined;
  if (!user?.id || !isAuthorizedUser(user.role)) return bad("Unauthorized", 401);

  const body = await request.json().catch(() => null);
  const currentPassword: unknown = body?.currentPassword, newPassword: unknown = body?.newPassword;
  if (typeof currentPassword !== "string" || typeof newPassword !== "string") return bad("Enter your current and new password.");

  const account = await prisma.user.findUnique({ where: { id: user.id }, select: { email: true, passwordHash: true } });
  if (!account) return bad("Unauthorized", 401);
  const { email } = account;

  const failures = await prisma.loginAttempt.count({ where: { email, createdAt: { gte: new Date(Date.now() - LOGIN_WINDOW_MS) } } });
  if (tooManyAttempts(failures, 0)) return bad("Too many attempts. Wait 15 minutes and try again.", 429);
  if (!(await bcrypt.compare(currentPassword, account.passwordHash))) {
    await prisma.loginAttempt.create({ data: { email } });
    return bad("Current password is incorrect");
  }

  const problem = newPasswordProblem(currentPassword, newPassword);
  if (problem) return bad(problem);

  await prisma.user.update({ where: { id: user.id }, data: { passwordHash: await bcrypt.hash(newPassword, 12), sessionVersion: { increment: 1 } } });
  await prisma.loginAttempt.deleteMany({ where: { email } });
  await prisma.activityLog.create({ data: { userId: user.id, module: "SETTINGS", action: "updated", summary: "Changed account password" } });
  return NextResponse.json({ ok: true, email });
}
