import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions, canAccessModule, dataOwnerOf } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const repeatRules = ["none", "daily", "weekly", "monthly", "yearly"] as const;
const colors = ["lavender", "mint", "peach", "periwinkle"] as const;

async function getUser(needsWrite = false) {
  const session = await getServerSession(authOptions);
  if (!session?.user) return null;
  const user = session.user as typeof session.user & { id: string; role: "ADMIN" | "USER" };
  return await canAccessModule(user.id, user.role, "CALENDAR", needsWrite) ? { ...user, id: await dataOwnerOf(user.id) } : null;
}

function addRepeat(date: Date, rule: string, count: number) {
  const next = new Date(date);
  if (rule === "daily") next.setDate(next.getDate() + count);
  if (rule === "weekly") next.setDate(next.getDate() + count * 7);
  if (rule === "monthly") next.setMonth(next.getMonth() + count);
  if (rule === "yearly") next.setFullYear(next.getFullYear() + count);
  return next;
}

function expandEvent(event: any, rangeStart: Date, rangeEnd: Date) {
  const result = [];
  const rule = event.repeatRule || "none";
  const limit = rule === "none" ? 1 : 370;
  for (let index = 0; index < limit; index += 1) {
    const startsAt = addRepeat(event.startsAt, rule, index);
    if (startsAt >= rangeEnd && index > 0) break;
    if (startsAt >= rangeStart && startsAt < rangeEnd) result.push({ ...event, startsAt, endsAt: event.endsAt ? addRepeat(event.endsAt, rule, index) : null, occurrence: index });
  }
  return result;
}

export async function GET(request: Request) {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { searchParams } = new URL(request.url);
  const rangeStart = new Date(searchParams.get("start") || new Date().toISOString());
  const rangeEnd = new Date(searchParams.get("end") || new Date(Date.now() + 31 * 86400000).toISOString());
  const events = await prisma.calendarEvent.findMany({ where: { OR: [{ userId: user.id }, { shared: true }], startsAt: { lt: rangeEnd } }, orderBy: { startsAt: "asc" } });
  return NextResponse.json(events.flatMap((event) => expandEvent(event, rangeStart, rangeEnd)).sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime()));
}

export async function POST(request: Request) {
  const user = await getUser(true);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await request.json();
  const title = typeof body.title === "string" ? body.title.trim() : "";
  if (!title || typeof body.startsAt !== "string") return NextResponse.json({ error: "Title and start time are required" }, { status: 400 });
  const event = await prisma.calendarEvent.create({ data: { userId: user.id, title, startsAt: new Date(body.startsAt), endsAt: body.endsAt ? new Date(body.endsAt) : null, location: body.location?.trim() || null, notes: body.notes?.trim() || null, color: colors.includes(body.color) ? body.color : "lavender", icon: typeof body.icon === "string" ? body.icon : "calendar", allDay: body.allDay === true, repeatRule: repeatRules.includes(body.repeatRule) ? body.repeatRule : "none", participants: Array.isArray(body.participants) ? body.participants.filter((value: unknown): value is string => typeof value === "string") : [], reminderEnabled: body.reminderEnabled === true, category: body.category?.trim() || null, source: body.source?.trim() || "calendar", shared: user.role === "ADMIN" && body.shared === true } });
  return NextResponse.json(event, { status: 201 });
}
