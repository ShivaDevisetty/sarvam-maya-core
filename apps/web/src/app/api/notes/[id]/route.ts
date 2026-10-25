import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { cleanTags, noteUser } from "@/lib/notesServer";

type Ctx = { params: Promise<{ id: string }> };

// PATCH /api/notes/<id> { title?, content?, tags?, pinned?, deleted? } - the editor autosaves through this.
// deleted: true moves the note to Recently Deleted, false restores it.
export async function PATCH(req: NextRequest, { params }: Ctx) {
  const auth = await noteUser();
  if (auth.error) return auth.error;
  const { id } = await params;
  const existing = await prisma.note.findFirst({ where: { id, userId: auth.userId } });
  if (!existing) return NextResponse.json({ error: "Note not found" }, { status: 404 });
  const body = await req.json().catch(() => ({}));
  const data: { title?: string; content?: string; tags?: string[]; pinned?: boolean; deletedAt?: Date | null } = {};
  if (typeof body.title === "string") data.title = body.title.trim().slice(0, 200) || "Untitled";
  if (typeof body.content === "string") data.content = body.content.slice(0, 100_000);
  if (body.tags !== undefined) data.tags = cleanTags(body.tags);
  if (typeof body.pinned === "boolean") data.pinned = body.pinned;
  if (typeof body.deleted === "boolean") data.deletedAt = body.deleted ? new Date() : null;
  if (!Object.keys(data).length) return NextResponse.json({ error: "Nothing to update" }, { status: 400 });
  const note = await prisma.note.update({ where: { id }, data });
  if (data.deletedAt !== undefined) await prisma.activityLog.create({ data: { userId: auth.userId!, module: "NOTES", action: data.deletedAt ? "deleted" : "restored", entityId: id, summary: `${data.deletedAt ? "Moved to Recently Deleted" : "Restored"} note ${note.title}` } });
  return NextResponse.json(note);
}

// DELETE /api/notes/<id> - removes the note for good (from Recently Deleted).
export async function DELETE(_req: NextRequest, { params }: Ctx) {
  const auth = await noteUser();
  if (auth.error) return auth.error;
  const { id } = await params;
  const note = await prisma.note.findFirst({ where: { id, userId: auth.userId } });
  if (!note) return NextResponse.json({ error: "Note not found" }, { status: 404 });
  await prisma.note.delete({ where: { id } });
  await prisma.activityLog.create({ data: { userId: auth.userId!, module: "NOTES", action: "deleted", entityId: id, summary: `Deleted note ${note.title} for good` } });
  return new NextResponse(null, { status: 204 });
}
