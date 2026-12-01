import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions, isAuthorizedUser, dataOwnerOf } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { autoColor, autoIcon } from "@/lib/expenseIcons";
import { suggestCategoryIcon } from "@/lib/categoryIcons";
import { decryptField, encryptField } from "@/lib/fieldCrypto";
import { maskReference } from "@/lib/regionalPresets";
import { money, type AccountDto, type CategoryDto, type TransactionDto } from "@/lib/expensesTypes";

// Expenses & Spending: the admin and invited members. Activity is logged under the FINANCE module name.
export async function getExpensesUser() {
  const session = await getServerSession(authOptions);
  if (!session?.user) return { error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  const userId = (session.user as any).id as string;
  const role = (session.user as any).role;
  const allowed = isAuthorizedUser(role);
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
  return { icon: icon || suggestCategoryIcon(name) || autoIcon(name), color: color || autoColor(name) };
}

export async function ownsAccount(userId: string, accountId: string) {
  return Boolean(await prisma.expenseAccount.findFirst({ where: { id: accountId, userId }, select: { id: true } }));
}

export async function ownsCategory(userId: string, categoryId: string) {
  return Boolean(await prisma.expenseCategory.findFirst({ where: { id: categoryId, userId }, select: { id: true } }));
}

export function accountDto(row: Record<string, any>, logoUrl: string | null): AccountDto {
  return { id: row.id, name: row.name, kind: row.kind, currency: row.currency, openingBalance: money(row.openingBalance)!, icon: row.icon, color: row.color, logoUrl, sortOrder: row.sortOrder, archived: row.archived, includeInWealth: Boolean(row.includeInWealth), wealthLinkRef: row.wealthLinkRef ?? null };
}

export function categoryDto(row: Record<string, any>): CategoryDto {
  return { id: row.id, name: row.name, group: row.group, isIncome: row.isIncome, icon: row.icon, color: row.color, sortOrder: row.sortOrder };
}

const chip = (row: { id: string; name: string; icon: string; color: string } | null | undefined) => (row ? { id: row.id, name: row.name, icon: row.icon, color: row.color } : null);

// A payment reference is stored encrypted (lib/fieldCrypto.ts); one that can't be opened shows as none.
export function openRef(stored: string | null | undefined) {
  if (!stored) return null;
  try { return decryptField(stored); } catch { return null; }
}

// The payment labels for a create or an update: a field left out of the request stays as it is, an empty one clears it.
export function paymentData(data: { paymentMethod?: string | null; paymentApp?: string | null; paymentRef?: string | null }) {
  return {
    ...(data.paymentMethod !== undefined ? { paymentMethod: data.paymentMethod || null } : {}),
    ...(data.paymentApp !== undefined ? { paymentApp: data.paymentApp || null } : {}),
    ...(data.paymentRef !== undefined ? { paymentRefEnc: data.paymentRef ? encryptField(data.paymentRef) : null } : {}),
  };
}

export function transactionDto(row: any): TransactionDto {
  return {
    id: row.id, type: row.type, description: row.description, merchant: row.merchant, categoryId: row.categoryId,
    currency: row.currency, amount: money(row.amount)!, date: row.date.toISOString().slice(0, 10),
    accountId: row.accountId, toAccountId: row.toAccountId, tags: row.tags, notes: row.notes,
    isRecurring: row.isRecurring, frequency: row.frequency, recurringEnds: row.recurringEnds?.toISOString().slice(0, 10) ?? null,
    paymentMethod: row.paymentMethod ?? null, paymentApp: row.paymentApp ?? null, paymentRefHint: maskReference(openRef(row.paymentRefEnc)),
    category: chip(row.category), account: chip(row.account), toAccount: chip(row.toAccount),
  };
}

// The one place the account balance is computed: opening balance, plus INCOME on the account and TRANSFERs
// landing on it, minus EXPENSE on the account and TRANSFERs leaving it. Only same-currency rows count.
// asOf: the balance at the end of that day (statement reconciliation, B4); without it, every transaction counts.
export async function accountBalance(userId: string, account: { id: string; currency: string; openingBalance: unknown }, asOf?: Date) {
  const by = asOf ? { date: { lte: asOf } } : {};
  const [inSum, outSum, transferIn, transferOut] = await Promise.all([
    prisma.expenseTransaction.aggregate({ where: { userId, currency: account.currency as any, accountId: account.id, type: "INCOME", ...by }, _sum: { amount: true } }),
    prisma.expenseTransaction.aggregate({ where: { userId, currency: account.currency as any, accountId: account.id, type: "EXPENSE", ...by }, _sum: { amount: true } }),
    prisma.expenseTransaction.aggregate({ where: { userId, currency: account.currency as any, toAccountId: account.id, type: "TRANSFER", ...by }, _sum: { amount: true } }),
    prisma.expenseTransaction.aggregate({ where: { userId, currency: account.currency as any, accountId: account.id, type: "TRANSFER", ...by }, _sum: { amount: true } }),
  ]);
  const num = (value: unknown) => Number(value ?? 0);
  return num(account.openingBalance) + num(inSum._sum.amount) - num(outSum._sum.amount) + num(transferIn._sum.amount) - num(transferOut._sum.amount);
}
