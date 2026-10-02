import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions, canAccessModule, dataOwnerOf } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { kindOf } from "@/lib/fileKinds";
import { MAX_UPLOAD_BYTES, saveUpload } from "@/lib/fileStore";
import { IDENTITY_FOLDER } from "@/lib/identityTypes";

export const runtime = "nodejs";

async function getOwner() {
  const session = await getServerSession(authOptions);
  const user = session?.user as { id: string; role: "ADMIN" | "USER" } | undefined;
  if (!user || !(await canAccessModule(user.id, user.role, "IDENTITY", true))) return null;
  return dataOwnerOf(user.id);
}

const MAX_PROOFS = 20;

// POST /api/identity/<id>/proofs (multipart files[]): attach photos or PDFs of the document. They are saved in Files,
// in the "Identity & Legal" folder (Photos for images, Documents for PDFs), linked to this record.
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const userId = await getOwner();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  const record = await prisma.identityRecord.findFirst({ where: { id, userId }, include: { _count: { select: { proofs: true } } } });
  if (!record) return NextResponse.json({ error: "Save the document first, then add its photos." }, { status: 404 });

  const form = await req.formData();
  const files = form.getAll("files").filter((v): v is File => v instanceof File);
  if (!files.length) return NextResponse.json({ error: "Choose a photo or PDF" }, { status: 400 });
  if (record._count.proofs + files.length > MAX_PROOFS) return NextResponse.json({ error: `Up to ${MAX_PROOFS} proofs per document` }, { status: 400 });
  const wrong = files.find((f) => { const kind = kindOf(f.name, f.type); return kind !== "PHOTO" && !(kind === "DOCUMENT" && (f.type === "application/pdf" || /\.pdf$/i.test(f.name))); });
  if (wrong) return NextResponse.json({ error: `${wrong.name}: add a photo (JPG, PNG, HEIC…) or a PDF` }, { status: 400 });
  const tooBig = files.find((f) => f.size > MAX_UPLOAD_BYTES);
  if (tooBig) return NextResponse.json({ error: `${tooBig.name} is larger than 100 MB` }, { status: 413 });

  const created = [];
  for (const file of files) created.push(await saveUpload(userId, file, { folder: IDENTITY_FOLDER, identityRecordId: record.id }));
  await prisma.activityLog.create({ data: { userId, module: "IDENTITY", action: "updated", entityId: record.id, summary: `Added ${files.length} proof${files.length === 1 ? "" : "s"} to ${record.identityType}` } });
  return NextResponse.json(created, { status: 201 });
}

// DELETE /api/identity/<id>/proofs?fileId=... : detach a proof from this document. The file itself stays in
// Files > Identity & Legal (delete it there if it should go for good).
export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const userId = await getOwner();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  const fileId = req.nextUrl.searchParams.get("fileId");
  if (!fileId) return NextResponse.json({ error: "fileId is required" }, { status: 400 });
  const result = await prisma.fileRecord.updateMany({ where: { id: fileId, userId, identityRecordId: id }, data: { identityRecordId: null } });
  return result.count ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "Not found" }, { status: 404 });
}
