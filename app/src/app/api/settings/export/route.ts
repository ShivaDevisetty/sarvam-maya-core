import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions, canAccessModule } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const userId = (session.user as any).id;
  const role = (session.user as any).role;
  if (!(await canAccessModule(userId, role, "SETTINGS"))) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const [profile, tasks, notes, deadlines, habits, fitness, events, files] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId }, select: { id: true, name: true, email: true, phoneNumber: true, profilePhotoUrl: true, nickname: true, role: true, timezone: true, country: true, currency: true, dateFormat: true, timeFormat: true, theme: true, accentColor: true, language: true, twoFactorOn: true, createdAt: true, updatedAt: true } }),
    prisma.task.findMany({ where: { userId } }), prisma.note.findMany({ where: { userId } }), prisma.deadline.findMany({ where: { userId } }), prisma.habit.findMany({ where: { userId }, include: { logs: true } }), prisma.fitnessEntry.findMany({ where: { userId } }), prisma.calendarEvent.findMany({ where: { userId } }), prisma.fileRecord.findMany({ where: { userId } }),
  ]);
  return new Response(JSON.stringify({ exportedAt: new Date().toISOString(), profile, tasks, notes, deadlines, habits, fitness, events, files }, null, 2), { headers: { "Content-Type": "application/json", "Content-Disposition": `attachment; filename="personal-dashboard-backup-${new Date().toISOString().slice(0, 10)}.json"` } });
}
