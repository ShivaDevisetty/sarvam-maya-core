import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions, canAccessModule, dataOwnerOf } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const actorId = (session.user as any).id;
  const role = (session.user as any).role;
  const allowed = await canAccessModule(actorId, role, "NOTES");
  if (!allowed) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const userId = await dataOwnerOf(actorId); // shared data: see dataOwnerOf

  const notes = await prisma.note.findMany({ where: { userId }, orderBy: { updatedAt: "desc" } });
  return NextResponse.json(notes);
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const actorId = (session.user as any).id;
  const role = (session.user as any).role;
  const allowed = await canAccessModule(actorId, role, "NOTES", true);
  if (!allowed) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const userId = await dataOwnerOf(actorId); // shared data: see dataOwnerOf

  const body = await req.json();
  const title = typeof body.title === "string" ? body.title.trim() : "";
  if (!title || typeof body.content !== "string") return NextResponse.json({ error: "Title and content are required" }, { status: 400 });

  const tags: string[] = Array.isArray(body.tags) ? body.tags.filter((tag: unknown): tag is string => typeof tag === "string").map((tag: string) => tag.trim()).filter(Boolean) : [];
  const note = await prisma.note.create({ data: { userId, title, content: body.content.trim(), tags } });

  await prisma.activityLog.create({ data: { userId, module: "NOTES", action: "created", entityId: note.id, summary: `Created note ${note.title}` } });
  return NextResponse.json(note, { status: 201 });
}
