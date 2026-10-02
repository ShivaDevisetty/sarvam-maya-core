import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions, dataOwnerOf, isAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

// GET /api/identity/<id>/activity -> this document's history (added, changed, proofs added), newest first.
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions);
  const user = session?.user as { id?: string; role?: string } | undefined;
  if (!user?.id || !isAdmin(user.role)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const userId = await dataOwnerOf(user.id);
  const { id } = await params;
  if (!(await prisma.identityRecord.findFirst({ where: { id, userId }, select: { id: true } }))) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const entries = await prisma.activityLog.findMany({ where: { userId, module: "IDENTITY", entityId: id }, orderBy: { createdAt: "desc" }, take: 100, select: { id: true, action: true, summary: true, createdAt: true } });
  return NextResponse.json({ entries });
}
