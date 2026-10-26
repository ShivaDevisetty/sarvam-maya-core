import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { CURRENCIES } from "@/lib/expensesTypes";
import { accountBalance, getExpensesUser } from "@/lib/expensesServer";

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
  const month = /^\d{4}-\d{2}$/.test(params.get("month") ?? "") ? params.get("month")! : monthKey(new Date());
  const currencyParam = params.get("currency");
  const currencies = currencyParam && CURRENCIES.includes(currencyParam as any) ? [currencyParam as (typeof CURRENCIES)[number]] : CURRENCIES;

  const { start, end } = monthRange(month);
  const months = prevMonths(month, 6);

  const [categories, bankAccts, creditCards, cashHoldings, budgetRows] = await Promise.all([
    prisma.expenseCategory.findMany({ where: { userId } }),
    prisma.bankAccount.findMany({ where: { userId } }),
    prisma.creditCard.findMany({ where: { userId } }),
    prisma.cashHolding.findMany({ where: { userId } }),
    prisma.budget.findMany({ where: { userId } }),
  ]);
  const accounts = [
    ...bankAccts.map((b) => ({ id: b.id, name: b.accountName, kind: "DEBIT", currency: b.currency, currentBalance: Number(b.currentBalance) })),
    ...creditCards.map((c) => ({ id: c.id, name: c.cardName, kind: "CREDIT", currency: c.currency, currentBalance: Number(c.currentBalance) })),
    ...cashHoldings.map((c) => ({ id: c.id, name: c.name, kind: "CASH", currency: c.currency, currentBalance: Number(c.amount) })),
  ];
  const categoryById = new Map(categories.map((c) => [c.id, c]));

  const out: Record<string, unknown> = {};

  for (const currency of currencies) {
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
      const catId = b.categoryIds[0] || "";
      const cat = catId ? categoryById.get(catId) : null;
      const spent = catId ? (byCategory.find((row) => row.categoryId === catId)?.total ?? 0) : 0;
      const limit = num(b.amount);
      const pct = limit > 0 ? (spent / limit) * 100 : 0;
      const status = pct > 100 ? "over" : pct > 85 ? "close" : "ok";
      return { categoryId: catId, name: b.name || cat?.name || "Budget", icon: cat?.icon ?? "cart", color: b.colour || cat?.color || "#5b6b7f", limit, spent, status };
    });

    const accountsOut = [];
    for (const account of accounts.filter((a) => a.currency === currency)) {
      const accFilter = {
        OR: [
          { accountRef: account.id },
          { bankAccountId: account.id },
          { creditCardId: account.id },
          { cashHoldingId: account.id },
        ],
      };
      const [balance, inThisMonth, outThisMonth] = await Promise.all([
        accountBalance(userId, account),
        prisma.expenseTransaction.aggregate({ where: { userId, currency, ...accFilter, type: "INCOME", date: { gte: start, lt: end } }, _sum: { amount: true } })
          .then((r) => num(r._sum?.amount)),
        prisma.expenseTransaction.aggregate({ where: { userId, currency, ...accFilter, type: "EXPENSE", date: { gte: start, lt: end } }, _sum: { amount: true } })
          .then((r) => num(r._sum?.amount)),
      ]);
      accountsOut.push({ id: account.id, name: account.name, kind: account.kind, icon: "wallet", color: "#00b37e", logoUrl: null, balance, inThisMonth, outThisMonth, archived: false });
    }

    out[currency] = {
      totals: { income: num(income._sum.amount), expense: thisMonthExpense, net: num(income._sum.amount) - thisMonthExpense, transactionCount, recurringCount },
      byCategory, byMerchant, trend, average: { average, thisMonth: thisMonthExpense, variancePct },
      budgets, accounts: accountsOut,
    };
  }

  return NextResponse.json({ month, currencies: out });
}
