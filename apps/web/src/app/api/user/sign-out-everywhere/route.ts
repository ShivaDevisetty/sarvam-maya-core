import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions, isAuthorizedUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

// POST /api/user/sign-out-everywhere -> Settings › Security's "Sign out everywhere": raises the signed-in account's
// sessionVersion, which lib/auth.ts compares on every request, so every session ends (this one too) and remembered
// devices (lib/trustedDevice.ts, bound to the same version) are forgotten. The account's own id, whichever account it is.
export async function POST() {
  const session = await getServerSession(authOptions);
  const user = session?.user as { id?: string; role?: string } | undefined;
  if (!user?.id || !isAuthorizedUser(user.role)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  await prisma.user.update({ where: { id: user.id }, data: { sessionVersion: { increment: 1 } } });
  await prisma.activityLog.create({ data: { userId: user.id, module: "SETTINGS", action: "updated", summary: "Signed out on every device" } });
  return NextResponse.json({ ok: true });
}
