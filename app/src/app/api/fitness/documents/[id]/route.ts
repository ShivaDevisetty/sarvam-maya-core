import { readFile } from "fs/promises";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { bad, documentPath, removeDocuments } from "@/lib/bankingServer";
import { getFitnessUser, logFitness } from "@/lib/fitnessApi";

export const runtime = "nodejs";

type Ctx = { params: Promise<{ id: string }> };

// GET /api/fitness/documents/<id> - download
export async function GET(_req: NextRequest, { params }: Ctx) {
  const auth = await getFitnessUser();
  if (auth.error) return auth.error;

  const doc = await prisma.healthDocument.findFirst({ where: { id: (await params).id, userId: auth.userId } });
  if (!doc) return bad("Not found", 404);
  const absolute = documentPath(doc.providerPath);
  if (!absolute) return bad("Invalid file path");

  const content = await readFile(absolute).catch(() => null);
  if (!content) return bad("The file is missing from storage", 404);
  return new Response(content, {
    headers: {
      "Content-Type": doc.mimeType,
      "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(doc.fileName)}`,
      "X-Content-Type-Options": "nosniff",
    },
  });
}

// DELETE /api/fitness/documents/<id>
export async function DELETE(_req: NextRequest, { params }: Ctx) {
  const auth = await getFitnessUser(true);
  if (auth.error) return auth.error;
  const userId = auth.userId!;
  const id = (await params).id;

  const doc = await prisma.healthDocument.findFirst({ where: { id, userId }, select: { id: true, title: true } });
  if (!doc) return bad("Not found", 404);

  await removeDocuments(userId, { id }, "healthDocument");
  await logFitness(userId, "deleted", id, `Deleted document ${doc.title}`);
  return NextResponse.json({ ok: true });
}
