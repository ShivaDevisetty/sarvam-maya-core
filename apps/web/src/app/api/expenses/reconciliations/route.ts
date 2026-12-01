import { NextRequest, NextResponse } from "next/server";
import type { AccountReconciliation, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { z } from "@/lib/zod";
import { isDateKey } from "@/lib/budgetPeriods";
import { accountBalance, bad, getExpensesUser, log, zodMessage } from "@/lib/expensesServer";
import { candidates, changesSince, confirmIsNew, difference, MAX_CHANGES, needsReview, statementSide } from "@/lib/reconcile";

// Statement reconciliation (B4), for one of the signed-in account holder's own accounts (Cashflow › Accounts):
// GET    ?accountId=            the last 12 confirmed periods, newest first, each with whether its balance has moved since,
//                               and the last 40 times a period was confirmed or reopened (ADR 0027)
// POST   { accountId, periodEnd, statementBalance, confirm? }
//                               Sarvix's balance on that date, the difference, and same-amount transactions that could
//                               explain it; with confirm, saves the period only when the difference is zero (409 otherwise)
// DELETE ?id=                   reopens a confirmed period: its record goes and its history stays; no transaction changes
// Nothing here adds, merges, deletes or adjusts a transaction, and nothing anywhere changes or deletes a history row.
const dayOf = (key: string) => new Date(`${key}T00:00:00.000Z`);
const keyOf = (date: Date) => date.toISOString().slice(0, 10);

const bodySchema = z.object({
  accountId: z.string().trim().min(1, "Account is required"),
  periodEnd: z.string().refine(isDateKey, "Use a real statement date (YYYY-MM-DD)"),
  statementBalance: z.number().min(-1e12).max(1e12).refine((v) => Math.abs(Math.round(v * 100) - v * 100) < 1e-6, "At most two decimals"),
  confirm: z.boolean().optional(),
});

// One confirm or reopen at a time for an account: the period and its history are read and written together.
const onePeriod = { maxWait: 10_000, timeout: 15_000 };
const lockAccount = (tx: Prisma.TransactionClient, accountId: string) => tx.$executeRaw`SELECT pg_advisory_xact_lock(17, hashtext(${accountId}))`;
// A period confirmed before history was kept gets its confirming written down first, at its own time.
async function keepConfirmed(tx: Prisma.TransactionClient, record: AccountReconciliation) {
  const { userId, accountId, periodEnd, statementBalance, appBalance, confirmedAt } = record;
  const known = await tx.reconciliationEvent.findFirst({ where: { userId, accountId, periodEnd, event: "CONFIRMED", at: { gte: confirmedAt } }, select: { id: true } });
  if (!known) await tx.reconciliationEvent.create({ data: { userId, accountId, periodEnd, event: "CONFIRMED", statementBalance, appBalance, at: confirmedAt } });
}
const busy = (error: { code?: string }) => {
  if (error?.code === "P2028" || error?.code === "P2034") return bad("Another change to this account is still being saved. Try again in a moment.", 503);
  throw error;
};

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
  const events = await prisma.reconciliationEvent.findMany({ where: { userId, accountId }, orderBy: { at: "desc" }, take: 40 });
  return NextResponse.json({
    account: { id: account.id, name: account.name, kind: account.kind, currency: account.currency }, history,
    events: events.map((row) => ({
      id: row.id, periodEnd: keyOf(row.periodEnd), event: row.event, statementBalance: Number(row.statementBalance), appBalance: Number(row.appBalance),
      changes: Array.isArray(row.changes) ? row.changes.length : 0, at: row.at.toISOString(),
    })),
  });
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

  // Confirming the same date again (a retry, a second tap) keeps the one record and adds nothing to its history unless a
  // balance is different. The record and its history row are written together.
  const row = await prisma.$transaction(async (tx) => {
    await lockAccount(tx, accountId);
    const where = { accountId_periodEnd: { accountId, periodEnd: dayOf(periodEnd) } };
    const before = await tx.accountReconciliation.findUnique({ where });
    if (before) await keepConfirmed(tx, before);
    if (before && !confirmIsNew({ statementBalance: Number(before.statementBalance), appBalance: Number(before.appBalance) }, statementBalance, appBalance)) return before;
    const confirmedAt = new Date();
    const saved = await tx.accountReconciliation.upsert({
      where,
      create: { userId, accountId, periodEnd: dayOf(periodEnd), statementBalance, appBalance, confirmedAt },
      update: { statementBalance, appBalance, confirmedAt },
    });
    await tx.reconciliationEvent.create({ data: { userId, accountId, periodEnd: dayOf(periodEnd), event: "CONFIRMED", statementBalance, appBalance, at: confirmedAt } });
    return saved;
  }, onePeriod).catch(busy);
  if (row instanceof NextResponse) return row;
  await log(userId, "reconciled", row.id, `Reconciled ${account.name} to ${periodEnd}`);
  return NextResponse.json({ ...result, reconciled: { id: row.id, periodEnd } }, { status: 201 });
}

export async function DELETE(req: NextRequest) {
  const auth = await getExpensesUser();
  if (auth.error) return auth.error;
  const userId = auth.userId!;
  const id = req.nextUrl.searchParams.get("id") ?? "";
  const record = id ? await prisma.accountReconciliation.findFirst({ where: { id, userId }, include: { account: { select: { id: true, kind: true, currency: true, openingBalance: true } } } }) : null;
  if (!record) return bad("Not found", 404);
  // Worked out before the lock is taken: what the period looks like now, and what changed since it was confirmed.
  const now = statementSide(record.account.kind, await accountBalance(userId, record.account, record.periodEnd));
  const edited = await prisma.expenseTransaction.findMany({
    where: { userId, date: { lte: record.periodEnd }, updatedAt: { gt: record.confirmedAt }, OR: [{ accountId: record.accountId }, { toAccountId: record.accountId }] },
    select: { id: true, createdAt: true, updatedAt: true }, orderBy: { updatedAt: "desc" }, take: MAX_CHANGES,
  });
  const reopened = await prisma.$transaction(async (tx) => {
    await lockAccount(tx, record.accountId);
    await keepConfirmed(tx, record);
    const removed = await tx.accountReconciliation.deleteMany({ where: { id, userId, confirmedAt: record.confirmedAt } });
    if (!removed.count) return null; // reopened or confirmed again meanwhile
    return tx.reconciliationEvent.create({ data: { userId, accountId: record.accountId, periodEnd: record.periodEnd, event: "REOPENED", statementBalance: record.statementBalance, appBalance: now, changes: changesSince(edited, record.confirmedAt) } });
  }, onePeriod).catch(busy);
  if (reopened instanceof NextResponse) return reopened;
  if (!reopened) return bad("Not found", 404);
  await log(userId, "reopened", id, "Reopened a reconciled statement period");
  return NextResponse.json({ ok: true });
}
