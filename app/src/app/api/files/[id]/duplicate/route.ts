import { randomUUID } from "crypto";
import path from "path";
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions, isAdmin, dataOwnerOf } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { kindOf } from "@/lib/fileKinds";
import { putBytes, readBytes } from "@/lib/storage/backends";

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
  if (file.providerPath.startsWith("vault:")) return NextResponse.json({ error: "Vault files can't be copied" }, { status: 409 });

  const taken = new Set((await prisma.fileRecord.findMany({ where: { userId, deletedAt: null }, select: { fileName: true } })).map((f) => f.fileName.toLowerCase()));
  const fileName = copyName(file.fileName, taken);
  const relativePath = path.join(userId, `${randomUUID()}-${fileName.replace(/[^a-zA-Z0-9._ -]/g, "_")}`);
  // The copy goes on the same backend as the original.
  const backend = file.backendId ? await prisma.storageBackend.findUnique({ where: { id: file.backendId } }) : null;
  try { await putBytes(backend, relativePath, await readBytes(backend, file.providerPath)); }
  catch (e) { return NextResponse.json({ error: e instanceof Error && /disconnected/.test(e.message) ? e.message : "The original file is missing from storage" }, { status: 404 }); }

  const record = await prisma.fileRecord.create({ data: { userId, fileName, category: file.category, providerPath: relativePath, backendId: file.backendId, sizeBytes: file.sizeBytes, mimeType: file.mimeType, hidden: file.hidden, folder: file.folder } });
  return NextResponse.json({ ...record, category: kindOf(record.fileName, record.mimeType) }, { status: 201 });
}
