import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions, canAccessModule } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions);
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const userId = (session.user as any).id;
  const role = (session.user as any).role;
  const allowed = await canAccessModule(userId, role, "NOTES", true);
  if (!allowed) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { id } = await params;
  const note = await prisma.note.findFirst({ where: { id, userId } });
  if (!note) return NextResponse.json({ error: "Note not found" }, { status: 404 });

  await prisma.note.delete({ where: { id } });
  await prisma.activityLog.create({ data: { userId, module: "NOTES", action: "deleted", entityId: id, summary: `Deleted note ${note.title}` } });
  return new NextResponse(null, { status: 204 });
}
