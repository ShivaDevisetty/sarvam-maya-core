import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { bad, getBankingUser, getSection, SECTION_INCLUDE, toDto } from "@/lib/bankingServer";

// DELETE /api/banking/cashflow/<id>/payments/<pid> - remove one recorded payment
export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ section: string; id: string; pid: string }> }) {
  const { section, id, pid } = await params;
  if (section !== "cashflow") return bad("Not found", 404);
  const auth = await getBankingUser("cashflow");
  if (auth.error) return auth.error;
  const userId = auth.userId!;

  // Ownership goes through the entry: a payment id alone is never trusted.
  const payment = await prisma.cashflowPayment.findFirst({ where: { id: pid, entryId: id, entry: { userId } }, include: { entry: { select: { person: true } } } });
  if (!payment) return bad("Not found", 404);

  await prisma.cashflowPayment.delete({ where: { id: payment.id } });
  await prisma.activityLog.create({ data: { userId, module: "BANKING", action: "deleted", entityId: id, summary: `Removed a payment for ${payment.entry.person}` } });

  const fresh = await prisma.cashflowEntry.findFirst({ where: { id, userId }, include: SECTION_INCLUDE.cashflow as { payments: true } });
  return NextResponse.json(toDto(getSection("cashflow")!, fresh!));
}
