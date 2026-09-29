import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions, canAccessModule, dataOwnerOf } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const actorId = (session.user as any).id;
  const role = (session.user as any).role;
  const allowed = await canAccessModule(actorId, role, "DEADLINES");
  if (!allowed) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const userId = await dataOwnerOf(actorId); // shared data: see dataOwnerOf

  const deadlines = await prisma.deadline.findMany({ where: { userId }, orderBy: { dueDate: "asc" } });
  return NextResponse.json(deadlines);
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const actorId = (session.user as any).id;
  const role = (session.user as any).role;
  const allowed = await canAccessModule(actorId, role, "DEADLINES", true);
  if (!allowed) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const userId = await dataOwnerOf(actorId); // shared data: see dataOwnerOf

  const body = await req.json();
  const title = typeof body.title === "string" ? body.title.trim() : "";
  if (!title || !body.dueDate) return NextResponse.json({ error: "Title and due date are required" }, { status: 400 });

  const deadline = await prisma.deadline.create({ data: { userId, title, dueDate: new Date(body.dueDate), category: body.category?.trim() || null, notes: body.notes?.trim() || null } });
  await prisma.activityLog.create({ data: { userId, module: "DEADLINES", action: "created", entityId: deadline.id, summary: `Created deadline ${deadline.title}` } });
  return NextResponse.json(deadline, { status: 201 });
}
