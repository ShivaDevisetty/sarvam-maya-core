import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions, canAccessModule, dataOwnerOf } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const repeatRules = ["none", "daily", "weekly", "monthly", "yearly"] as const;
const colors = ["lavender", "mint", "peach", "periwinkle"] as const;

async function getUser() {
  const session = await getServerSession(authOptions);
  if (!session?.user) return null;
  const user = session.user as typeof session.user & { id: string; role: "ADMIN" | "USER" };
  return await canAccessModule(user.id, user.role, "CALENDAR", true) ? { ...user, id: await dataOwnerOf(user.id) } : null;
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  const body = await request.json();
  const existing = await prisma.calendarEvent.findFirst({ where: { id, userId: user.id } });
  if (!existing) return NextResponse.json({ error: "Event not found" }, { status: 404 });
  const title = typeof body.title === "string" ? body.title.trim() : "";
  const startsAt = new Date(body.startsAt);
  const endsAt = body.endsAt ? new Date(body.endsAt) : null;
  if (!title || Number.isNaN(startsAt.getTime()) || (endsAt && Number.isNaN(endsAt.getTime()))) return NextResponse.json({ error: "Title and a valid start time are required" }, { status: 400 });
  const text = (value: unknown) => (typeof value === "string" && value.trim() ? value.trim() : null);
  const event = await prisma.calendarEvent.update({ where: { id }, data: { title, startsAt, endsAt, location: text(body.location), notes: text(body.notes), color: colors.includes(body.color) ? body.color : existing.color, icon: typeof body.icon === "string" ? body.icon : existing.icon, allDay: Boolean(body.allDay), repeatRule: repeatRules.includes(body.repeatRule) ? body.repeatRule : existing.repeatRule, participants: Array.isArray(body.participants) ? body.participants.filter((value: unknown): value is string => typeof value === "string") : [], reminderEnabled: Boolean(body.reminderEnabled), category: text(body.category) } });
  return NextResponse.json(event);
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  const result = await prisma.calendarEvent.deleteMany({ where: { id, userId: user.id } });
  if (!result.count) return NextResponse.json({ error: "Event not found" }, { status: 404 });
  return new NextResponse(null, { status: 204 });
}
