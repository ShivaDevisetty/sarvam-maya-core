import bcrypt from "bcryptjs";
import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions, canAccessModule } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function POST(request: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const userId = (session.user as any).id;
  const role = (session.user as any).role;
  if (!(await canAccessModule(userId, role, "SETTINGS", true))) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const body = await request.json();
  if (typeof body.currentPassword !== "string" || typeof body.newPassword !== "string" || body.newPassword.length < 8) return NextResponse.json({ error: "Use a new password with at least 8 characters" }, { status: 400 });
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user || !(await bcrypt.compare(body.currentPassword, user.passwordHash))) return NextResponse.json({ error: "Current password is incorrect" }, { status: 400 });

  await prisma.user.update({ where: { id: userId }, data: { passwordHash: await bcrypt.hash(body.newPassword, 10) } });
  await prisma.activityLog.create({ data: { userId, module: "SETTINGS", action: "updated", summary: "Changed account password" } });
  return NextResponse.json({ ok: true });
}
