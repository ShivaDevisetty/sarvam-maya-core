import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { cleanTags, noteUser, TRASH_DAYS } from "@/lib/notesServer";

// GET /api/notes - every note, newest edit first, including Recently Deleted ones (deletedAt set).
// Notes deleted more than 30 days ago are removed for good first.
export async function GET() {
  const auth = await noteUser();
  if (auth.error) return auth.error;
  await prisma.note.deleteMany({ where: { userId: auth.userId, deletedAt: { lt: new Date(Date.now() - TRASH_DAYS * 86400000) } } });
  const notes = await prisma.note.findMany({ where: { userId: auth.userId }, orderBy: { updatedAt: "desc" } });
  return NextResponse.json(notes);
}

// POST /api/notes { title?, content?, tags? } - a new note may start empty (it is written in the editor).
export async function POST(req: NextRequest) {
  const auth = await noteUser();
  if (auth.error) return auth.error;
  const body = await req.json().catch(() => ({}));
  const title = typeof body.title === "string" && body.title.trim() ? body.title.trim().slice(0, 200) : "New note";
  const content = typeof body.content === "string" ? body.content.slice(0, 100_000) : "";
  const note = await prisma.note.create({ data: { userId: auth.userId!, title, content, tags: cleanTags(body.tags) } });
  await prisma.activityLog.create({ data: { userId: auth.userId!, module: "NOTES", action: "created", entityId: note.id, summary: `Created note ${note.title}` } });
  return NextResponse.json(note, { status: 201 });
}
