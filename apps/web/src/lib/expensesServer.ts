import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions, isAdmin, dataOwnerOf } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { autoColor, autoIcon } from "@/lib/expenseIcons";
import { suggestCashewIcon } from "@/lib/cashewIcons";
import { money, type AccountDto, type CategoryDto, type TransactionDto } from "@/lib/expensesTypes";

// Expenses & Spending: any signed-in admin (both accounts). Activity is logged under the FINANCE module name.
export async function getExpensesUser() {
  const session = await getServerSession(authOptions);
  if (!session?.user) return { error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  const userId = (session.user as any).id as string;
  const role = (session.user as any).role as "ADMIN";
  const allowed = isAdmin(role);
  if (!allowed) return { error: NextResponse.json({ error: "Forbidden" }, { status: 403 }) };
  return { userId: await dataOwnerOf(userId) };
}

export const bad = (message: string, status = 400) => NextResponse.json({ error: message }, { status });

export function zodMessage(error: { issues: { message: string; path: PropertyKey[] }[] }) {
  const first = error.issues[0];
  return first?.path?.length ? `${first.path.join(".")}: ${first.message}` : first?.message ?? "Invalid request";
}

export async function log(userId: string, action: string, entityId: string, summary: string) {
  await prisma.activityLog.create({ data: { userId, module: "FINANCE", action, entityId, summary } });
}

// Icon/color: use what was given, otherwise auto-derive from the name so a new row is never grey or unlabelled.
export function iconColorFor(name: string, icon?: string, color?: string) {
  return { icon: icon || suggestCashewIcon(name) || autoIcon(name), color: color || autoColor(name) };
}

export async function ownsAccount(userId: string, accountId: string) {
  if (!accountId) return false;
  if (accountId.includes(":")) {
    const [sec, id] = accountId.split(":");
    if (sec === "accounts") return Boolean(await prisma.bankAccount.findFirst({ where: { id, userId }, select: { id: true } }));
    if (sec === "cards") return Boolean(await prisma.creditCard.findFirst({ where: { id, userId }, select: { id: true } }));
    if (sec === "cash") return Boolean(await prisma.cashHolding.findFirst({ where: { id, userId }, select: { id: true } }));
  }
  const [b, c, h] = await Promise.all([
    prisma.bankAccount.findFirst({ where: { id: accountId, userId }, select: { id: true } }),
    prisma.creditCard.findFirst({ where: { id: accountId, userId }, select: { id: true } }),
    prisma.cashHolding.findFirst({ where: { id: accountId, userId }, select: { id: true } }),
  ]);
  return Boolean(b || c || h);
}

export async function ownsCategory(userId: string, categoryId: string) {
  return Boolean(await prisma.expenseCategory.findFirst({ where: { id: categoryId, userId }, select: { id: true } }));
}

export function accountDto(row: Record<string, any>, logoUrl: string | null): AccountDto {
  return { id: row.id, name: row.name ?? row.cardName ?? row.institution ?? "Account", kind: row.kind ?? row.accountType ?? "account", currency: row.currency, openingBalance: money(row.openingBalance ?? row.currentBalance)!, icon: row.icon ?? "wallet", color: row.color ?? "#00b37e", logoUrl, sortOrder: row.sortOrder ?? 0, archived: row.archived ?? false };
}

export function categoryDto(row: Record<string, any>): CategoryDto {
  return { id: row.id, name: row.name, group: row.group, isIncome: row.isIncome, icon: row.icon, color: row.color, sortOrder: row.sortOrder };
}

const chip = (row: { id: string; name: string; icon: string; color: string } | null | undefined) => (row ? { id: row.id, name: row.name, icon: row.icon, color: row.color } : null);

export function transactionDto(row: any): TransactionDto {
  const acc = row.bankAccount || row.creditCard || row.cashHolding;
  const chipAcc = acc ? { id: acc.id, name: acc.name ?? acc.cardName ?? acc.institution ?? "Account", icon: "wallet", color: "#00b37e" } : null;
  return {
    id: row.id, type: row.type, description: row.description, merchant: row.merchant, categoryId: row.categoryId,
    currency: row.currency, amount: money(row.amount)!, date: row.date.toISOString().slice(0, 10),
    accountId: row.accountRef ?? row.bankAccountId ?? row.creditCardId ?? row.cashHoldingId ?? null,
    toAccountId: row.toAccountRef ?? null,
    tags: row.tags, notes: row.notes,
    isRecurring: row.isRecurring, frequency: row.frequency, recurringEnds: row.recurringEnds?.toISOString().slice(0, 10) ?? null,
    category: chip(row.category), account: chipAcc, toAccount: null,
  };
}

// The one place the account balance is computed: opening balance, plus INCOME on the account and TRANSFERs
// landing on it, minus EXPENSE on the account and TRANSFERs leaving it. Only same-currency rows count.
export async function accountBalance(userId: string, account: { id: string; currency: string; openingBalance?: unknown }) {
  const accFilter = {
    OR: [
      { accountRef: account.id },
      { bankAccountId: account.id },
      { creditCardId: account.id },
      { cashHoldingId: account.id },
    ],
  };
  const toAccFilter = {
    toAccountRef: account.id,
  };
  const [inSum, outSum, transferIn, transferOut] = await Promise.all([
    prisma.expenseTransaction.aggregate({ where: { userId, currency: account.currency, type: "INCOME", ...accFilter }, _sum: { amount: true } }),
    prisma.expenseTransaction.aggregate({ where: { userId, currency: account.currency, type: "EXPENSE", ...accFilter }, _sum: { amount: true } }),
    prisma.expenseTransaction.aggregate({ where: { userId, currency: account.currency, type: "TRANSFER", ...toAccFilter }, _sum: { amount: true } }),
    prisma.expenseTransaction.aggregate({ where: { userId, currency: account.currency, type: "TRANSFER", ...accFilter }, _sum: { amount: true } }),
  ]);
  const num = (value: unknown) => Number(value ?? 0);
  return num(account.openingBalance ?? 0) + num(inSum._sum?.amount) - num(outSum._sum?.amount) + num(transferIn._sum?.amount) - num(transferOut._sum?.amount);
}
