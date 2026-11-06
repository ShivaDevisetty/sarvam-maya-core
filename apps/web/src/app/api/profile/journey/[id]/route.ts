import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { JOURNEY_FOLDER, parseMilestone } from "@/lib/journey";
import { ATTACHMENT_RULES, journeyUser, MILESTONE_SELECT } from "@/lib/journeyServer";
import { claimModuleFile } from "@/lib/moduleDocs";
import { moveToTrash } from "@/lib/storage/trash";

export const runtime = "nodejs";

// The milestone, only when it is this account's own.
const own = (id: string, userId: string) => prisma.lifeMilestone.findFirst({ where: { id, userId }, select: { id: true, category: true, subCategory: true, driveFileId: true } });

// PATCH /api/profile/journey/<id> { any field from POST; fileId: "<id>" attaches a new file, fileId: null removes it }
// -> the updated milestone. A replaced or removed file moves to Files › Trash (it can be restored there).
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const userId = await journeyUser();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  const current = await own(id, userId);
  if (!current) return NextResponse.json({ error: "Milestone not found" }, { status: 404 });
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object" || Array.isArray(body)) return NextResponse.json({ error: "Send the changes as JSON" }, { status: 400 });
  const parsed = parseMilestone(body, true, current);
  if ("error" in parsed) return NextResponse.json({ error: parsed.error }, { status: 400 });

  const { metrics, realmCoordinates, ...rest } = parsed.data;
  const data: Prisma.LifeMilestoneUpdateInput = { ...rest };
  if (metrics !== undefined) data.metrics = metrics ?? Prisma.DbNull;
  if (realmCoordinates !== undefined) data.realmCoordinates = realmCoordinates ?? Prisma.DbNull;
  let oldFile: string | null = null;
  if ("fileId" in body) {
    if (body.fileId) {
      const claimed = await claimModuleFile(userId, body.fileId, JOURNEY_FOLDER, ATTACHMENT_RULES);
      if (!claimed.file) return NextResponse.json({ error: claimed.error }, { status: 400 });
      data.file = { connect: { id: claimed.file.id } };
      data.driveFileName = claimed.file.fileName;
    } else {
      data.file = { disconnect: true };
      data.driveFileName = null;
    }
    oldFile = current.driveFileId;
  }
  const milestone = await prisma.lifeMilestone.update({ where: { id }, data, select: MILESTONE_SELECT });
  if (oldFile && oldFile !== milestone.driveFileId) await moveToTrash([oldFile]);
  return NextResponse.json(milestone);
}

// DELETE /api/profile/journey/<id> -> 204. Its attached file moves to Files › Trash.
export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const userId = await journeyUser();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  const current = await own(id, userId);
  if (!current) return NextResponse.json({ error: "Milestone not found" }, { status: 404 });
  await prisma.lifeMilestone.delete({ where: { id } });
  if (current.driveFileId) await moveToTrash([current.driveFileId]);
  return new NextResponse(null, { status: 204 });
}
