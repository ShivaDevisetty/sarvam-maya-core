import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions, isAdmin, dataOwnerOf } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { shelfOf } from "@/lib/fileKinds";
import { copyBytes } from "@/lib/storage/backends";

export const runtime = "nodejs";

// "report.pdf" -> "report - Copy.pdf", then "report - Copy (2).pdf" ... like Windows Explorer.
function copyName(fileName: string, taken: Set<string>) {
  const dot = fileName.lastIndexOf(".");
  const [base, ext] = dot > 0 ? [fileName.slice(0, dot), fileName.slice(dot)] : [fileName, ""];
  for (let n = 1; ; n++) {
    const candidate = `${base} - Copy${n === 1 ? "" : ` (${n})`}${ext}`;
    if (!taken.has(candidate.toLowerCase())) return candidate;
  }
}

// POST /api/files/<id>/duplicate: copies the stored file and adds it to the same shelf.
export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions);
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const signedIn = session.user as typeof session.user & { id: string; role: "ADMIN" };
  if (!(isAdmin(signedIn.role))) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const userId = await dataOwnerOf(signedIn.id);

  const { id } = await params;
  const file = await prisma.fileRecord.findFirst({ where: { id, userId, deletedAt: null } });
  if (!file) return NextResponse.json({ error: "File not found" }, { status: 404 });

  const taken = new Set((await prisma.fileRecord.findMany({ where: { userId, deletedAt: null }, select: { fileName: true } })).map((f) => f.fileName.toLowerCase()));
  const fileName = copyName(file.fileName, taken);
  let stored;
  try { stored = await copyBytes(file, fileName, userId); }
  catch { return NextResponse.json({ error: "The original file is missing from storage" }, { status: 404 }); }

  const record = await prisma.fileRecord.create({ data: { userId, fileName, category: file.category, provider: stored.provider, providerPath: stored.providerPath, sizeBytes: file.sizeBytes, mimeType: file.mimeType, hidden: file.hidden, folder: file.folder } });
  return NextResponse.json({ ...record, category: shelfOf(record) }, { status: 201 });
}
