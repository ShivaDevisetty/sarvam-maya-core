import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions, canAccessModule, dataOwnerOf } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

async function authorizedUser() {
  const session = await getServerSession(authOptions);
  if (!session?.user) return null;
  const userId = (session.user as any).id;
  const role = (session.user as any).role;
  const allowed = await canAccessModule(userId, role, "DEADLINES", true);
  return allowed ? { userId: await dataOwnerOf(userId) } : null;
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await authorizedUser();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const existing = await prisma.deadline.findFirst({ where: { id, userId: auth.userId } });
  if (!existing) return NextResponse.json({ error: "Deadline not found" }, { status: 404 });

  const body = await req.json();
  const deadline = await prisma.deadline.update({ where: { id }, data: { completed: Boolean(body.completed) } });
  await prisma.activityLog.create({ data: { userId: auth.userId, module: "DEADLINES", action: "updated", entityId: id, summary: `${deadline.completed ? "Completed" : "Reopened"} deadline ${deadline.title}` } });
  return NextResponse.json(deadline);
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await authorizedUser();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const deadline = await prisma.deadline.findFirst({ where: { id, userId: auth.userId } });
  if (!deadline) return NextResponse.json({ error: "Deadline not found" }, { status: 404 });

  await prisma.deadline.delete({ where: { id } });
  await prisma.activityLog.create({ data: { userId: auth.userId, module: "DEADLINES", action: "deleted", entityId: id, summary: `Deleted deadline ${deadline.title}` } });
  return new NextResponse(null, { status: 204 });
}
