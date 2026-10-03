import { readFile } from "fs/promises";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { bad, documentPath } from "@/lib/bankingServer";
import { getFitnessUser, logFitness, removeHealthDocs } from "@/lib/fitnessApi";
import { moveToTrash } from "@/lib/storage/trash";

export const runtime = "nodejs";

type Ctx = { params: Promise<{ id: string }> };

const INLINE_TYPES = ["application/pdf", "image/png", "image/jpeg", "image/gif", "image/webp"];

// GET /api/fitness/documents/<id> - download; ?inline=1 opens a PDF or photo in the browser instead
export async function GET(req: NextRequest, { params }: Ctx) {
  const auth = await getFitnessUser();
  if (auth.error) return auth.error;

  const doc = await prisma.healthDocument.findFirst({ where: { id: (await params).id, userId: auth.userId } });
  if (!doc) return bad("Not found", 404);
  // Saved in Files › Fitness: Files serves it (same inline rules as the Files viewer).
  // A relative Location, so it works behind the reverse proxy (the request URL here is the internal one).
  if (doc.fileId) return new NextResponse(null, { status: 307, headers: { Location: `/api/files/${doc.fileId}${req.nextUrl.searchParams.get("inline") === "1" ? "?inline=1" : ""}` } });
  const absolute = documentPath(doc.providerPath);
  if (!absolute) return bad("Invalid file path");

  const content = await readFile(absolute).catch(() => null);
  if (!content) return bad("The file is missing from storage", 404);
  // Only PDFs and images are shown inline; everything else (Word, ZIP...) still downloads.
  const inline = req.nextUrl.searchParams.get("inline") === "1" && INLINE_TYPES.includes(doc.mimeType);
  return new Response(content, {
    headers: {
      "Content-Type": doc.mimeType,
      "Content-Disposition": `${inline ? "inline" : "attachment"}; filename*=UTF-8''${encodeURIComponent(doc.fileName)}`,
      "X-Content-Type-Options": "nosniff",
    },
  });
}

// DELETE /api/fitness/documents/<id> - the file moves to Files › Trash; restoring it there brings the report back
export async function DELETE(_req: NextRequest, { params }: Ctx) {
  const auth = await getFitnessUser(true);
  if (auth.error) return auth.error;
  const userId = auth.userId!;
  const id = (await params).id;

  const doc = await prisma.healthDocument.findFirst({ where: { id, userId }, select: { id: true, title: true, fileId: true } });
  if (!doc) return bad("Not found", 404);

  if (doc.fileId) await moveToTrash([doc.fileId]);
  else await removeHealthDocs(userId, { id });
  await logFitness(userId, "deleted", id, `Deleted document ${doc.title}`);
  return NextResponse.json({ ok: true });
}
