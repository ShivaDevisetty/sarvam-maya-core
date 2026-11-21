import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import bcrypt from "bcryptjs";
import { authOptions, isAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { audit } from "@/lib/audit";
import { MIN_PASSWORD_LENGTH } from "@/lib/admins";
import { ownPasswordCheck } from "@/lib/storage/guard";

// POST /api/settings/users/password { userId, password, newPassword } -> a member's new (temporary) password, set by the
// admin for a member who forgot theirs: the app sends no email, so this is the way back in. Needs the admin's own
// password; only a member's account, never the admin's own (that has Settings › Security and the recovery key). The
// member is signed out everywhere and changes it themselves in Settings › Security.
const fail = (error: string, status: number) => NextResponse.json({ error }, { status, headers: { "Cache-Control": "no-store" } });

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  const admin = session?.user as { id: string; role: string } | undefined;
  if (!admin || !isAdmin(admin.role)) return fail("Unauthorized. Admin privileges required.", 403);

  const body = (await req.json().catch(() => null)) as { userId?: unknown; password?: unknown; newPassword?: unknown } | null;
  if (typeof body?.userId !== "string" || typeof body.newPassword !== "string") return fail("Expected { userId, password, newPassword }", 400);
  if (body.newPassword.length < MIN_PASSWORD_LENGTH || body.newPassword.length > 200) return fail(`Use ${MIN_PASSWORD_LENGTH} to 200 characters.`, 400);
  const own = await ownPasswordCheck(admin.id, body.password);
  if (own === "locked") return fail("Too many wrong passwords. Wait 15 minutes and try again.", 429);
  if (own === "wrong") return fail("That isn't your password.", 403);

  const member = await prisma.user.findUnique({ where: { id: body.userId }, select: { id: true, role: true, email: true } });
  if (!member || member.role !== "MEMBER") return fail("Only a member's password can be set here.", 404);

  await prisma.user.update({
    where: { id: member.id },
    data: { passwordHash: await bcrypt.hash(body.newPassword, 12), sessionVersion: { increment: 1 } },
  });
  // Someone who forgot their password has usually tripped the sign-in lock trying; the new one works at once.
  await prisma.loginAttempt.deleteMany({ where: { email: member.email } });
  // The password is set; a failed audit note mustn't report the change as failed.
  await audit(admin.id, "accounts", "member.password-set", member.id).catch((e) => console.error("audit member.password-set", e));
  return NextResponse.json({ ok: true });
}
