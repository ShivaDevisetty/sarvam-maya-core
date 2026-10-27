import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { bad } from "@/lib/bankingServer";
import { getFitnessUser, logFitness, removeHealthDocs } from "@/lib/fitnessApi";
import { moveToTrash } from "@/lib/storage/trash";
import { createPresignedStorageDownload } from "@/lib/storage";

export const runtime = "nodejs";

type Ctx = { params: Promise<{ id: string }> };

// GET /api/fitness/documents/<id> - download; ?inline=1 opens a PDF or photo in the browser instead
export async function GET(req: NextRequest, { params }: Ctx) {
  const auth = await getFitnessUser();
  if (auth.error) return auth.error;

  const doc = await prisma.healthDocument.findFirst({ where: { id: (await params).id, userId: auth.userId } });
  if (!doc) return bad("Not found", 404);

  // If stored in Cloudflare R2 / S3 storage, redirect to authenticated presigned download URL
  if (doc.providerPath && doc.providerPath.startsWith("uploads/")) {
    try {
      const { downloadUrl } = await createPresignedStorageDownload({
        userId: auth.userId!,
        key: doc.providerPath,
      });
      return NextResponse.redirect(downloadUrl, 307);
    } catch {
      return bad("Unable to generate storage download link", 403);
    }
  }

  // Saved in Files › Fitness: Files serves it (same inline rules as the Files viewer). A relative Location works
  // behind any proxy.
  if (!doc.fileId) return bad("The file is missing from storage", 404);
  return new NextResponse(null, { status: 307, headers: { Location: `/api/files/${doc.fileId}${req.nextUrl.searchParams.get("inline") === "1" ? "?inline=1" : ""}` } });
}

// DELETE /api/fitness/documents/<id> - the file moves to Files › Trash; restoring it there brings the report back
export async function DELETE(_req: NextRequest, { params }: Ctx) {
  const auth = await getFitnessUser();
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
