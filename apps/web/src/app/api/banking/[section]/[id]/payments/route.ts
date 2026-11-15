import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { bad, getBankingUser, getSection, loanTerms, outstandingOf, SECTION_INCLUDE, syncLoanBalance, toDto } from "@/lib/bankingServer";
import { claimLoanFiles } from "@/lib/loanFiles";
import { checkBudgetRecordQuota } from "@/lib/quotas";

// POST /api/banking/<cashflow|loans>/<id>/payments { amount, paidOn, note?, fileIds? } - record a repayment, with
// its proof (uploaded files, ADR 0020) linked in the same write. Deliberately does NOT create a Transaction: these are
// their own ledgers. A loan's payment reworks its balance (syncLoanBalance) and counts toward Budget's records limit.
export async function POST(req: NextRequest, { params }: { params: Promise<{ section: string; id: string }> }) {
  const { section, id } = await params;
  if (section !== "cashflow" && section !== "loans") return bad("Not found", 404);
  const auth = await getBankingUser(section);
  if (auth.error) return auth.error;
  const userId = auth.userId!;

  const row = section === "cashflow"
    ? await prisma.cashflowEntry.findFirst({ where: { id, userId }, include: { payments: true } })
    : await prisma.loan.findFirst({ where: { id, userId }, include: { payments: true } });
  if (!row) return bad("Not found", 404);
  if (section === "loans") {
    // A loan's balance follows its payments only once it has its terms; a typed-in balance has nothing to follow.
    if (!loanTerms(row)) return bad("Add the amount borrowed, a start date and an end date or monthly payment to this loan first");
    const quota = await checkBudgetRecordQuota(userId);
    if (!quota.allowed) return bad(quota.error, 403);
  }

  const body = await req.json().catch(() => null);
  const amount = typeof body?.amount === "string" && body.amount.trim() ? Number(body.amount) : body?.amount;
  if (typeof amount !== "number" || !Number.isFinite(amount) || amount <= 0 || Math.abs(Math.round(amount * 100) - amount * 100) > 1e-6) return bad("Payment must be greater than 0, with at most 2 decimals");

  const paidOn = typeof body?.paidOn === "string" && /^\d{4}-\d{2}-\d{2}$/.test(body.paidOn) ? body.paidOn : null;
  if (!paidOn || Number.isNaN(Date.parse(paidOn))) return bad("Paid on must be a valid date");
  // ponytail: one day of slack, because the server runs on UTC and the user may be ahead of it (e.g. IST).
  const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
  if (paidOn > tomorrow) return bad("Paid on cannot be in the future");

  const note = typeof body?.note === "string" && body.note.trim() ? body.note.trim().slice(0, 200) : null;

  // What's outstanding includes interest when the entry or loan has it.
  const outstanding = Math.round(outstandingOf(section, row) * 100) / 100;
  if (amount > outstanding + 1e-9) return bad(`Only ${row.currency} ${outstanding.toFixed(2)} is outstanding`);

  const files = await claimLoanFiles(userId, body?.fileIds);
  if (files.error) return bad(files.error);
  const attachments = files.ids!.length ? { create: files.ids!.map((fileId) => ({ userId, fileId })) } : undefined;
  const date = new Date(`${paidOn}T00:00:00.000Z`);
  const who = section === "cashflow" ? (row as { person: string }).person : (row as { lender: string }).lender;

  if (section === "cashflow") await prisma.cashflowPayment.create({ data: { entryId: row.id, amount, paidOn: date, note, attachments } });
  else {
    await prisma.loanPayment.create({ data: { loanId: row.id, amount, paidOn: date, note, attachments } });
    await syncLoanBalance(userId, row.id);
  }
  await prisma.activityLog.create({ data: { userId, module: "BANKING", action: "created", entityId: row.id, summary: `Recorded a payment for ${who}` } });

  const fresh = await (section === "cashflow" ? prisma.cashflowEntry : prisma.loan as any).findFirst({ where: { id: row.id }, include: SECTION_INCLUDE[section] });
  return NextResponse.json(toDto(getSection(section)!, fresh!), { status: 201 });
}
