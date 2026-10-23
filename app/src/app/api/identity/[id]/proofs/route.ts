import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions, isAdmin, dataOwnerOf } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { kindOf } from "@/lib/fileKinds";
import { IDENTITY_FOLDER } from "@/lib/identityTypes";
import { moveToTrash } from "@/lib/storage/trash";

export const runtime = "nodejs";

async function getOwner() {
  const session = await getServerSession(authOptions);
  const user = session?.user as { id: string; role: "ADMIN" } | undefined;
  if (!user || !(isAdmin(user.role))) return null;
  return dataOwnerOf(user.id);
}

const MAX_PROOFS = 20;

// POST /api/identity/<id>/proofs { fileIds }: attach photos or PDFs of the document. The browser uploads them to
// Files › Documents › My IDs first (photos too, so they stay out of the Photos gallery); this links them to the record.
// Files that can't be proofs go to the Trash, since they were uploaded only for this.
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const userId = await getOwner();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  const body = await req.json().catch(() => null);
  const ids = Array.isArray(body?.fileIds) ? (body.fileIds as unknown[]).filter((v): v is string => typeof v === "string").slice(0, MAX_PROOFS) : [];
  const files = ids.length ? await prisma.fileRecord.findMany({ where: { id: { in: ids }, userId, folder: IDENTITY_FOLDER, identityRecordId: null, deletedAt: null } }) : [];
  if (!files.length) return NextResponse.json({ error: "Choose a photo or PDF" }, { status: 400 });
  const reject = async (error: string, status = 400) => { await moveToTrash(files.map((f) => f.id)); return NextResponse.json({ error }, { status }); };

  const record = await prisma.identityRecord.findFirst({ where: { id, userId }, include: { _count: { select: { proofs: true } } } });
  if (!record) return reject("Save the document first, then add its photos.", 404);
  if (record._count.proofs + files.length > MAX_PROOFS) return reject(`Up to ${MAX_PROOFS} proofs per document`);
  const wrong = files.find((f) => { const kind = kindOf(f.fileName, f.mimeType); return kind !== "PHOTO" && !(kind === "DOCUMENT" && (f.mimeType === "application/pdf" || /\.pdf$/i.test(f.fileName))); });
  if (wrong) return reject(`${wrong.fileName}: add a photo (JPG, PNG, HEIC…) or a PDF`);

  await prisma.fileRecord.updateMany({ where: { id: { in: files.map((f) => f.id) } }, data: { identityRecordId: record.id } });
  await prisma.activityLog.create({ data: { userId, module: "IDENTITY", action: "updated", entityId: record.id, summary: `Added ${files.length} proof${files.length === 1 ? "" : "s"} to ${record.identityType}` } });
  return NextResponse.json(files.map((f) => ({ ...f, identityRecordId: record.id, category: "DOCUMENT" })), { status: 201 });
}

// DELETE /api/identity/<id>/proofs?fileId=... : detach a proof from this document. The file itself stays in
// Files > My IDs (delete it there if it should go for good).
export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const userId = await getOwner();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  const fileId = req.nextUrl.searchParams.get("fileId");
  if (!fileId) return NextResponse.json({ error: "fileId is required" }, { status: 400 });
  const result = await prisma.fileRecord.updateMany({ where: { id: fileId, userId, identityRecordId: id }, data: { identityRecordId: null } });
  return result.count ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "Not found" }, { status: 404 });
}
