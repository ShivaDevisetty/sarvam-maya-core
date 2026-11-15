import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { bad, getBankingUser } from "@/lib/bankingServer";
import { claimLoanFiles } from "@/lib/loanFiles";
import { moveToTrash } from "@/lib/storage/trash";

export const runtime = "nodejs";

// Proof and documents in Budget › Loans after the fact (ADR 0020): add files to an owed/lent entry, a loan, or one of
// their payments, or take one off. A new entry, loan or payment links its files in its own request instead.
type Parent = "cashflow" | "cashflowPayment" | "loans" | "loanPayment";
const SECTION: Record<Parent, "cashflow" | "loans"> = { cashflow: "cashflow", cashflowPayment: "cashflow", loans: "loans", loanPayment: "loans" };
const COLUMN: Record<Parent, "cashflowEntryId" | "cashflowPaymentId" | "loanId" | "loanPaymentId"> = { cashflow: "cashflowEntryId", cashflowPayment: "cashflowPaymentId", loans: "loanId", loanPayment: "loanPaymentId" };

// The parent, if it's this owner's: a payment through its entry or loan.
async function owns(userId: string, parent: Parent, id: string) {
  const where = { id };
  if (parent === "cashflow") return prisma.cashflowEntry.findFirst({ where: { ...where, userId }, select: { id: true } });
  if (parent === "cashflowPayment") return prisma.cashflowPayment.findFirst({ where: { ...where, entry: { userId } }, select: { id: true } });
  if (parent === "loans") return prisma.loan.findFirst({ where: { ...where, userId }, select: { id: true } });
  return prisma.loanPayment.findFirst({ where: { ...where, loan: { userId } }, select: { id: true } });
}

// POST /api/banking/attachments { parent: "cashflow" | "cashflowPayment" | "loans" | "loanPayment", parentId, fileIds }
//   -> 201 { files: [{ id, fileId, name, type }] }: every file now on that record (up to 5)
export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const parent = body?.parent as Parent;
  if (!body || !Object.prototype.hasOwnProperty.call(SECTION, parent) || typeof body.parentId !== "string") return bad("Say which entry, loan or payment the files are for");
  const auth = await getBankingUser(SECTION[parent]);
  if (auth.error) return auth.error;
  const userId = auth.userId!;

  if (!(await owns(userId, parent, body.parentId))) return bad("Not found", 404);
  const where = { userId, [COLUMN[parent]]: body.parentId };
  const files = await claimLoanFiles(userId, body.fileIds, await prisma.loanAttachment.count({ where }));
  if (files.error) return bad(files.error);
  if (!files.ids!.length) return bad("Choose a file");

  await prisma.loanAttachment.createMany({ data: files.ids!.map((fileId) => ({ userId, fileId, [COLUMN[parent]]: body.parentId })) });
  await prisma.activityLog.create({ data: { userId, module: "BANKING", action: "updated", entityId: body.parentId, summary: `Attached ${files.ids!.length} file${files.ids!.length === 1 ? "" : "s"} in Loans` } });
  const all = await prisma.loanAttachment.findMany({ where: { ...where, file: { deletedAt: null } }, orderBy: { createdAt: "asc" }, select: { id: true, file: { select: { id: true, fileName: true, mimeType: true } } } });
  return NextResponse.json({ files: all.map((a) => ({ id: a.id, fileId: a.file.id, name: a.file.fileName, type: a.file.mimeType })) }, { status: 201 });
}

// DELETE /api/banking/attachments?id=<attachment id> - take a file off; the file moves to Files › Trash.
export async function DELETE(req: NextRequest) {
  const id = req.nextUrl.searchParams.get("id");
  if (!id) return bad("id is required");
  // Either section's guard: both are open to members, on their own data; the row's owner decides the rest.
  const auth = await getBankingUser("cashflow");
  if (auth.error) return auth.error;
  const row = await prisma.loanAttachment.findFirst({ where: { id, userId: auth.userId! }, select: { id: true, fileId: true } });
  if (!row) return bad("Not found", 404);
  await moveToTrash([row.fileId]);
  await prisma.loanAttachment.delete({ where: { id: row.id } });
  await prisma.activityLog.create({ data: { userId: auth.userId!, module: "BANKING", action: "updated", entityId: row.id, summary: "Removed a file in Loans" } });
  return NextResponse.json({ ok: true });
}
