import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { CURRENCIES } from "@/lib/expensesTypes";
import { accountBalance, getExpensesUser } from "@/lib/expensesServer";
import { budgetStatus } from "@/lib/budgetPeriods";

const num = (value: unknown) => Number(value ?? 0);
const monthRange = (month: string) => {
  const start = new Date(`${month}-01T00:00:00.000Z`);
  const end = new Date(start); end.setUTCMonth(end.getUTCMonth() + 1);
  return { start, end };
};
const monthKey = (date: Date) => date.toISOString().slice(0, 7);
const prevMonths = (month: string, count: number) => {
  const [year, mon] = month.split("-").map(Number);
  return Array.from({ length: count }, (_, i) => { const d = new Date(Date.UTC(year, mon - 1 - (count - 1 - i), 1)); return monthKey(d); });
};

// GET /api/expenses/summary?month=YYYY-MM&currency=USD|INR|ALL
// Every aggregate below is a groupBy/aggregate query (SQL-side), never a full-row pull into Node.
export async function GET(req: NextRequest) {
  const auth = await getExpensesUser();
  if (auth.error) return auth.error;
  const userId = auth.userId!;
  const params = req.nextUrl.searchParams;
  const month = /^\d{4}-(0[1-9]|1[0-2])$/.test(params.get("month") ?? "") ? params.get("month")! : monthKey(new Date());
  const currencyParam = params.get("currency");
  const currencies = currencyParam && CURRENCIES.includes(currencyParam as any) ? [currencyParam as (typeof CURRENCIES)[number]] : CURRENCIES;

  const { start, end } = monthRange(month);
  const months = prevMonths(month, 6);

  const [categories, accounts, budgetRows] = await Promise.all([
    prisma.expenseCategory.findMany({ where: { userId } }),
    prisma.expenseAccount.findMany({ where: { userId }, orderBy: [{ archived: "asc" }, { sortOrder: "asc" }, { name: "asc" }] }),
    // Monthly budgets only: this is a month's summary. The Budgets tab shows every period (/api/expenses/budgets).
    prisma.expenseBudget.findMany({ where: { userId, period: "MONTHLY" }, include: { categories: { select: { id: true } } }, orderBy: [{ pinned: "desc" }, { sortOrder: "asc" }, { createdAt: "asc" }] }),
  ]);
  const categoryById = new Map(categories.map((c) => [c.id, c]));
  // Every currency asked for; with none asked, USD and INR (as always) plus each other currency an account is kept in,
  // so a CAD or GBP account shows without six empty summaries' worth of queries for everyone else.
  const held = new Set(accounts.map((account) => account.currency));
  const shown = currencyParam ? currencies : currencies.filter((c) => c === "USD" || c === "INR" || held.has(c));

  const out: Record<string, unknown> = {};

  for (const currency of shown) {
    const [income, expense, recurringCount] = await Promise.all([
      prisma.expenseTransaction.aggregate({ where: { userId, currency, type: "INCOME", date: { gte: start, lt: end } }, _sum: { amount: true }, _count: true }),
      prisma.expenseTransaction.aggregate({ where: { userId, currency, type: "EXPENSE", date: { gte: start, lt: end } }, _sum: { amount: true }, _count: true }),
      prisma.expenseTransaction.count({ where: { userId, currency, isRecurring: true, date: { gte: start, lt: end } } }),
    ]);
    const transactionCount = income._count + expense._count + await prisma.expenseTransaction.count({ where: { userId, currency, type: "TRANSFER", date: { gte: start, lt: end } } });

    const byCategoryRows = await prisma.expenseTransaction.groupBy({ by: ["categoryId"], where: { userId, currency, type: "EXPENSE", date: { gte: start, lt: end }, categoryId: { not: null } }, _sum: { amount: true } });
    const byCategory = byCategoryRows
      .map((row) => { const cat = categoryById.get(row.categoryId!); return cat ? { categoryId: cat.id, name: cat.name, icon: cat.icon, color: cat.color, total: num(row._sum.amount) } : null; })
      .filter((row): row is NonNullable<typeof row> => row !== null)
      .sort((a, b) => b.total - a.total);

    const byMerchantRows = await prisma.expenseTransaction.groupBy({ by: ["merchant"], where: { userId, currency, type: "EXPENSE", date: { gte: start, lt: end }, merchant: { not: null } }, _sum: { amount: true }, orderBy: { _sum: { amount: "desc" } }, take: 6 });
    const byMerchant = byMerchantRows.map((row) => ({ merchant: row.merchant!, total: num(row._sum.amount) }));

    const trend = [];
    for (const key of months) {
      const { start: mStart, end: mEnd } = monthRange(key);
      const [mIncome, mExpense] = await Promise.all([
        prisma.expenseTransaction.aggregate({ where: { userId, currency, type: "INCOME", date: { gte: mStart, lt: mEnd } }, _sum: { amount: true } }),
        prisma.expenseTransaction.aggregate({ where: { userId, currency, type: "EXPENSE", date: { gte: mStart, lt: mEnd } }, _sum: { amount: true } }),
      ]);
      trend.push({ month: key, income: num(mIncome._sum.amount), expense: num(mExpense._sum.amount) });
    }
    const nonZero = trend.filter((row) => row.expense > 0);
    const average = nonZero.length ? nonZero.reduce((sum, row) => sum + row.expense, 0) / nonZero.length : 0;
    const thisMonthExpense = num(expense._sum.amount);
    const variancePct = average > 0 ? ((thisMonthExpense - average) / average) * 100 : 0;

    const budgets = budgetRows.filter((b) => b.currency === currency).map((b) => {
      const categoryIds = b.categories.map((c) => c.id);
      // No categories: a limit on all of the month's spending.
      const spent = categoryIds.length ? byCategory.filter((row) => categoryIds.includes(row.categoryId)).reduce((sum, row) => sum + row.total, 0) : thisMonthExpense;
      const first = categoryIds.length ? categoryById.get(categoryIds[0]) : undefined;
      const limit = num(b.amount);
      return { id: b.id, name: b.name, categoryIds, pinned: b.pinned, icon: first?.icon ?? "piggy-bank", color: first?.color ?? "#5b6b7f", limit, spent, status: budgetStatus(spent, limit) };
    });

    // Each account's transaction count (all time), for the account strip (ADR 0019).
    const counts = await prisma.expenseTransaction.groupBy({ by: ["accountId"], where: { userId, currency }, _count: true, _max: { date: true } });
    // A transfer in counts as activity too (Planning's stale-balance warning).
    const arrivals = await prisma.expenseTransaction.groupBy({ by: ["toAccountId"], where: { userId, currency, toAccountId: { not: null } }, _count: true, _max: { date: true } });
    const accountsOut = [];
    for (const account of accounts.filter((a) => a.currency === currency)) {
      const [balance, inThisMonth, outThisMonth, logoFile] = await Promise.all([
        accountBalance(userId, account),
        prisma.expenseTransaction.aggregate({ where: { userId, currency, accountId: account.id, type: "INCOME", date: { gte: start, lt: end } }, _sum: { amount: true } })
          .then((r) => num(r._sum.amount)),
        prisma.expenseTransaction.aggregate({ where: { userId, currency, accountId: account.id, type: "EXPENSE", date: { gte: start, lt: end } }, _sum: { amount: true } })
          .then((r) => num(r._sum.amount)),
        account.logoFileId ? prisma.fileRecord.findFirst({ where: { id: account.logoFileId, deletedAt: null }, select: { id: true } }) : null,
      ]);
      accountsOut.push({ id: account.id, name: account.name, kind: account.kind, icon: account.icon, color: account.color, logoUrl: logoFile ? `/api/files/${logoFile.id}` : null, balance, inThisMonth, outThisMonth, archived: account.archived, txCount: counts.find((c) => c.accountId === account.id)?._count ?? 0,
        lastActivity: [counts.find((c) => c.accountId === account.id)?._max.date, arrivals.find((c) => c.toAccountId === account.id)?._max.date].flatMap((date) => (date ? [date.toISOString().slice(0, 10)] : [])).sort().pop() ?? null });
    }

    out[currency] = {
      totals: { income: num(income._sum.amount), expense: thisMonthExpense, net: num(income._sum.amount) - thisMonthExpense, transactionCount, recurringCount },
      byCategory, byMerchant, trend, average: { average, thisMonth: thisMonthExpense, variancePct },
      budgets, accounts: accountsOut,
    };
  }

  return NextResponse.json({ month, currencies: out });
}
