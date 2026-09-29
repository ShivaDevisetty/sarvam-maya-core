import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions, canAccessModule, dataOwnerOf } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

function startOfDay(date: Date) {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions);
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const actorId = (session.user as any).id;
  const role = (session.user as any).role;
  const allowed = await canAccessModule(actorId, role, "HABITS", true);
  if (!allowed) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const userId = await dataOwnerOf(actorId); // shared data: see dataOwnerOf

  const { id } = await params;
  const habit = await prisma.habit.findFirst({ where: { id, userId } });
  if (!habit) return NextResponse.json({ error: "Habit not found" }, { status: 404 });

  const date = startOfDay(new Date());
  const existing = await prisma.habitLog.findUnique({ where: { habitId_date: { habitId: id, date } } });
  if (existing) await prisma.habitLog.delete({ where: { id: existing.id } });
  else await prisma.habitLog.create({ data: { habitId: id, userId, date } });

  await prisma.activityLog.create({ data: { userId, module: "HABITS", action: existing ? "deleted" : "created", entityId: id, summary: `${existing ? "Unchecked" : "Completed"} habit ${habit.name} for today` } });
  return NextResponse.json({ completed: !existing, date });
}
