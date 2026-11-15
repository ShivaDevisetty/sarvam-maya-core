import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { bad, getBankingUser, getSection, SECTION_INCLUDE, syncLoanBalance, toDto } from "@/lib/bankingServer";
import { trashLoanFiles } from "@/lib/loanFiles";

// DELETE /api/banking/<cashflow|loans>/<id>/payments/<pid> - remove one recorded payment; its proof moves to
// Files › Trash, and a loan's balance is worked out again.
export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ section: string; id: string; pid: string }> }) {
  const { section, id, pid } = await params;
  if (section !== "cashflow" && section !== "loans") return bad("Not found", 404);
  const auth = await getBankingUser(section);
  if (auth.error) return auth.error;
  const userId = auth.userId!;

  // Ownership goes through the entry or loan: a payment id alone is never trusted.
  if (section === "cashflow") {
    const payment = await prisma.cashflowPayment.findFirst({ where: { id: pid, entryId: id, entry: { userId } }, include: { entry: { select: { person: true } } } });
    if (!payment) return bad("Not found", 404);
    await trashLoanFiles(userId, { cashflowPaymentId: payment.id });
    await prisma.cashflowPayment.delete({ where: { id: payment.id } });
    await prisma.activityLog.create({ data: { userId, module: "BANKING", action: "deleted", entityId: id, summary: `Removed a payment for ${payment.entry.person}` } });
  } else {
    const payment = await prisma.loanPayment.findFirst({ where: { id: pid, loanId: id, loan: { userId } }, include: { loan: { select: { lender: true } } } });
    if (!payment) return bad("Not found", 404);
    await trashLoanFiles(userId, { loanPaymentId: payment.id });
    await prisma.loanPayment.delete({ where: { id: payment.id } });
    await syncLoanBalance(userId, id);
    await prisma.activityLog.create({ data: { userId, module: "BANKING", action: "deleted", entityId: id, summary: `Removed a payment for ${payment.loan.lender}` } });
  }

  const fresh = await (section === "cashflow" ? prisma.cashflowEntry : prisma.loan as any).findFirst({ where: { id, userId }, include: SECTION_INCLUDE[section] });
  return NextResponse.json(toDto(getSection(section)!, fresh!));
}
