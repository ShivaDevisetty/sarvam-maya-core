import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { z } from "@/lib/zod";
import { isDateKey } from "@/lib/budgetPeriods";
import { accountBalance, bad, getExpensesUser, log, zodMessage } from "@/lib/expensesServer";
import { candidates, difference, needsReview, statementSide } from "@/lib/reconcile";

// Statement reconciliation (B4), for one of the signed-in account holder's own accounts (Cashflow › Accounts):
// GET    ?accountId=            the last 12 confirmed periods, newest first, each with whether its balance has moved since
// POST   { accountId, periodEnd, statementBalance, confirm? }
//                               Sarvix's balance on that date, the difference, and same-amount transactions that could
//                               explain it; with confirm, saves the period only when the difference is zero (409 otherwise)
// DELETE ?id=                   reopens a confirmed period (removes its record; no transaction changes)
// Nothing here adds, merges, deletes or adjusts a transaction.
const dayOf = (key: string) => new Date(`${key}T00:00:00.000Z`);
const keyOf = (date: Date) => date.toISOString().slice(0, 10);

const bodySchema = z.object({
  accountId: z.string().trim().min(1, "Account is required"),
  periodEnd: z.string().refine(isDateKey, "Use a real statement date (YYYY-MM-DD)"),
  statementBalance: z.number().min(-1e12).max(1e12).refine((v) => Math.abs(Math.round(v * 100) - v * 100) < 1e-6, "At most two decimals"),
  confirm: z.boolean().optional(),
});

async function ownAccount(userId: string, accountId: string) {
  return prisma.expenseAccount.findFirst({ where: { id: accountId, userId }, select: { id: true, name: true, kind: true, currency: true, openingBalance: true } });
}

export async function GET(req: NextRequest) {
  const auth = await getExpensesUser();
  if (auth.error) return auth.error;
  const userId = auth.userId!;
  const accountId = req.nextUrl.searchParams.get("accountId") ?? "";
  const account = accountId ? await ownAccount(userId, accountId) : null;
  if (!account) return bad("Account not found", 404);
  const rows = await prisma.accountReconciliation.findMany({ where: { userId, accountId }, orderBy: { periodEnd: "desc" }, take: 12 });
  const history = await Promise.all(rows.map(async (row) => {
    const now = await accountBalance(userId, account, row.periodEnd);
    return {
      id: row.id, periodEnd: keyOf(row.periodEnd), statementBalance: Number(row.statementBalance), appBalance: Number(row.appBalance),
      appBalanceNow: statementSide(account.kind, now), needsReview: needsReview(Number(row.appBalance), account.kind, now), confirmedAt: row.confirmedAt.toISOString(),
    };
  }));
  return NextResponse.json({ account: { id: account.id, name: account.name, kind: account.kind, currency: account.currency }, history });
}

export async function POST(req: NextRequest) {
  const auth = await getExpensesUser();
  if (auth.error) return auth.error;
  const userId = auth.userId!;
  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return bad(zodMessage(parsed.error));
  const { accountId, periodEnd, statementBalance, confirm } = parsed.data;
  if (periodEnd > keyOf(new Date(Date.now() + 86_400_000))) return bad("A statement date can't be in the future");
  const account = await ownAccount(userId, accountId);
  if (!account) return bad("Account not found", 404);

  const balance = await accountBalance(userId, account, dayOf(periodEnd));
  const diff = difference(statementBalance, account.kind, balance);
  const appBalance = statementSide(account.kind, balance);
  const from = new Date(dayOf(periodEnd).getTime() - 10 * 86_400_000), to = new Date(dayOf(periodEnd).getTime() + 10 * 86_400_000);
  const nearby = diff === 0 ? [] : await prisma.expenseTransaction.findMany({
    where: { userId, currency: account.currency, date: { gte: from, lte: to }, OR: [{ accountId }, { toAccountId: accountId }] },
    select: { id: true, type: true, description: true, amount: true, date: true }, orderBy: { date: "asc" }, take: 200,
  });
  const result = {
    periodEnd, currency: account.currency, statementBalance, appBalance, difference: diff,
    candidates: candidates(nearby.map((row) => ({ id: row.id, type: row.type, description: row.description, amount: Number(row.amount), date: keyOf(row.date) })), diff, periodEnd),
  };
  if (!confirm) return NextResponse.json(result);
  if (diff !== 0) return NextResponse.json({ ...result, error: "The statement and Sarvix differ, so this period can't be confirmed yet." }, { status: 409 });

  // Confirming the same date again (a retry, a second tap) updates the one record.
  const save = () => prisma.accountReconciliation.upsert({
    where: { accountId_periodEnd: { accountId, periodEnd: dayOf(periodEnd) } },
    create: { userId, accountId, periodEnd: dayOf(periodEnd), statementBalance, appBalance },
    update: { statementBalance, appBalance, confirmedAt: new Date() },
  });
  // Two first confirmations at the same moment: the one that lost the insert finds the record and updates it.
  const row = await save().catch((error: { code?: string }) => {
    if (error?.code === "P2002") return save();
    throw error;
  });
  await log(userId, "reconciled", row.id, `Reconciled ${account.name} to ${periodEnd}`);
  return NextResponse.json({ ...result, reconciled: { id: row.id, periodEnd } }, { status: 201 });
}

export async function DELETE(req: NextRequest) {
  const auth = await getExpensesUser();
  if (auth.error) return auth.error;
  const userId = auth.userId!;
  const id = req.nextUrl.searchParams.get("id") ?? "";
  const removed = id ? await prisma.accountReconciliation.deleteMany({ where: { id, userId } }) : { count: 0 };
  if (!removed.count) return bad("Not found", 404);
  await log(userId, "reopened", id, "Reopened a reconciled statement period");
  return NextResponse.json({ ok: true });
}
