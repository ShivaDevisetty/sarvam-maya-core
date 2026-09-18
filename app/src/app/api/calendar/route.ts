import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions, canAccessModule } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

async function getUser(needsWrite = false) {
  const session = await getServerSession(authOptions);
  if (!session?.user) return null;

  const user = session.user as typeof session.user & { id: string; role: "ADMIN" | "USER" };
  const allowed = await canAccessModule(user.id, user.role, "CALENDAR", needsWrite);
  return allowed ? user : null;
}

export async function GET(request: Request) {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const start = searchParams.get("start");
  const end = searchParams.get("end");
  const events = await prisma.calendarEvent.findMany({
    where: {
      OR: [{ userId: user.id }, { shared: true }],
      ...(start && end ? { startsAt: { gte: new Date(start), lt: new Date(end) } } : {}),
    },
    orderBy: { startsAt: "asc" },
  });

  return NextResponse.json(events);
}

export async function POST(request: Request) {
  const user = await getUser(true);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json();
  const title = typeof body.title === "string" ? body.title.trim() : "";
  if (!title || typeof body.startsAt !== "string") {
    return NextResponse.json({ error: "Title and start time are required" }, { status: 400 });
  }

  const event = await prisma.calendarEvent.create({
    data: {
      userId: user.id,
      title,
      startsAt: new Date(body.startsAt),
      endsAt: typeof body.endsAt === "string" && body.endsAt ? new Date(body.endsAt) : null,
      location: typeof body.location === "string" && body.location.trim() ? body.location.trim() : null,
      notes: typeof body.notes === "string" && body.notes.trim() ? body.notes.trim() : null,
      shared: user.role === "ADMIN" && body.shared === true,
    },
  });

  return NextResponse.json(event, { status: 201 });
}

export async function DELETE(request: Request) {
  const user = await getUser(true);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const id = new URL(request.url).searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Event id is required" }, { status: 400 });

  await prisma.calendarEvent.deleteMany({ where: { id, userId: user.id } });
  return new NextResponse(null, { status: 204 });
}
