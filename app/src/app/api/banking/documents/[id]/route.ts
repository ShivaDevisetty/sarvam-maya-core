import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { bad, getBankingUser } from "@/lib/bankingServer";
import { removeModuleDocs } from "@/lib/moduleDocs";
import { moveToTrash } from "@/lib/storage/trash";

export const runtime = "nodejs";

type Ctx = { params: Promise<{ id: string }> };

// GET /api/banking/documents/<id> - download (?inline=1 opens it in the browser when Files allows that type)
export async function GET(req: NextRequest, { params }: Ctx) {
  const auth = await getBankingUser();
  if (auth.error) return auth.error;

  const doc = await prisma.financialDocument.findFirst({ where: { id: (await params).id, userId: auth.userId } });
  if (!doc) return bad("Not found", 404);
  // Saved in Files › Documents › Net Worth: Files serves it. A relative Location works behind any proxy.
  if (!doc.fileId) return bad("The file is missing from storage", 404);
  return new NextResponse(null, { status: 307, headers: { Location: `/api/files/${doc.fileId}${req.nextUrl.searchParams.get("inline") === "1" ? "?inline=1" : ""}` } });
}

// DELETE /api/banking/documents/<id> - the file moves to Files › Trash; restoring it there brings the document back
export async function DELETE(_req: NextRequest, { params }: Ctx) {
  const auth = await getBankingUser(true);
  if (auth.error) return auth.error;
  const userId = auth.userId!;
  const id = (await params).id;

  const doc = await prisma.financialDocument.findFirst({ where: { id, userId }, select: { id: true, title: true, fileId: true } });
  if (!doc) return bad("Not found", 404);

  if (doc.fileId) await moveToTrash([doc.fileId]);
  else await removeModuleDocs("financialDocument", userId, { id });
  await prisma.activityLog.create({ data: { userId, module: "BANKING", action: "deleted", entityId: id, summary: `Deleted document ${doc.title}` } });
  return NextResponse.json({ ok: true });
}
