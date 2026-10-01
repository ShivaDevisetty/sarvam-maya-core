import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions, canAccessModule, dataOwnerOf } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

function startOfDay(date: Date) {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const actorId = (session.user as any).id;
  const role = (session.user as any).role;
  const allowed = await canAccessModule(actorId, role, "HABITS");
  if (!allowed) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const userId = await dataOwnerOf(actorId); // shared data: see dataOwnerOf

  const today = startOfDay(new Date());
  const sevenDaysAgo = new Date(today);
  sevenDaysAgo.setUTCDate(sevenDaysAgo.getUTCDate() - 6);
  const habits = await prisma.habit.findMany({ where: { userId }, orderBy: [{ position: { sort: "asc", nulls: "last" } }, { createdAt: "asc" }], include: { logs: { where: { date: { gte: sevenDaysAgo, lte: today } }, orderBy: { date: "asc" } } } });
  return NextResponse.json(habits);
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const actorId = (session.user as any).id;
  const role = (session.user as any).role;
  const allowed = await canAccessModule(actorId, role, "HABITS", true);
  if (!allowed) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const userId = await dataOwnerOf(actorId); // shared data: see dataOwnerOf

  const body = await req.json();
  const name = typeof body.name === "string" ? body.name.trim() : "";
  if (!name) return NextResponse.json({ error: "Habit name is required" }, { status: 400 });

  const targetPerWeek = Number(body.targetPerWeek ?? 7);
  const habit = await prisma.habit.create({ data: { userId, name, targetPerWeek: Number.isFinite(targetPerWeek) ? Math.min(7, Math.max(1, targetPerWeek)) : 7 } });
  await prisma.activityLog.create({ data: { userId, module: "HABITS", action: "created", entityId: habit.id, summary: `Created habit ${habit.name}` } });
  return NextResponse.json(habit, { status: 201 });
}

// PATCH /api/habits { order: [id, ...] } - save a drag-and-drop order
export async function PATCH(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const actorId = (session.user as any).id;
  const allowed = await canAccessModule(actorId, (session.user as any).role, "HABITS", true);
  if (!allowed) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const userId = await dataOwnerOf(actorId);

  const body = await req.json().catch(() => null);
  if (!Array.isArray(body?.order)) return NextResponse.json({ error: "order is required" }, { status: 400 });
  const ids = body.order.filter((id: unknown): id is string => typeof id === "string").slice(0, 500);
  await prisma.$transaction(ids.map((id: string, index: number) => prisma.habit.updateMany({ where: { id, userId }, data: { position: index } })));
  return NextResponse.json({ ok: true });
}
