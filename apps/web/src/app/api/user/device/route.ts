import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions, isAuthorizedUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { DEVICE_COOKIE, DEVICE_MS, deviceToken } from "@/lib/trustedDevice";

// POST /api/user/device -> marks this browser as one the signed-in account uses (lib/trustedDevice.ts): an httpOnly
// cookie, sent only to /api/auth, that lets a later sign-in from here past the per-email lock. The login page asks for
// it after signing in with "Remember me" ticked. The account's own id, whichever account it is.
export async function POST() {
  const session = await getServerSession(authOptions);
  const user = session?.user as { id?: string; role?: string } | undefined;
  if (!user?.id || !isAuthorizedUser(user.role)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const secret = process.env.NEXTAUTH_SECRET;
  const account = await prisma.user.findUnique({ where: { id: user.id }, select: { sessionVersion: true } });
  if (!account || !secret) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const res = NextResponse.json({ ok: true });
  res.cookies.set(DEVICE_COOKIE, deviceToken(user.id, account.sessionVersion ?? 0, secret), {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/api/auth", maxAge: DEVICE_MS / 1000,
  });
  return res;
}
