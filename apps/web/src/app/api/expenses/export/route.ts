import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { categoryDto, getExpensesUser, transactionDto } from "@/lib/expensesServer";

// CSV field quoting: quote if it contains a comma, quote or newline; double any inner quotes.
function csvField(value: string) {
  return /[",\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

const CSV_COLUMNS = ["id", "type", "date", "description", "merchant", "category", "currency", "amount", "account", "tags", "notes", "recurring", "frequency"] as const;

// GET /api/expenses/export?format=json|csv&month=YYYY-MM
export async function GET(req: NextRequest) {
  const auth = await getExpensesUser();
  if (auth.error) return auth.error;
  const userId = auth.userId!;
  const params = req.nextUrl.searchParams;
  const format = params.get("format") === "csv" ? "csv" : "json";
  const month = params.get("month");
  const stamp = new Date().toISOString().slice(0, 10);

  const dateFilter = month && /^\d{4}-\d{2}$/.test(month) ? (() => { const start = new Date(`${month}-01T00:00:00.000Z`); const end = new Date(start); end.setUTCMonth(end.getUTCMonth() + 1); return { gte: start, lt: end }; })() : undefined;

  if (format === "csv") {
    const rows = await prisma.expenseTransaction.findMany({
      where: { userId, ...(dateFilter ? { date: dateFilter } : {}) },
      include: {
        category: { select: { name: true } },
        bankAccount: { select: { accountName: true } },
        creditCard: { select: { cardName: true } },
        cashHolding: { select: { name: true } },
      },
      orderBy: { date: "desc" },
    });
    const lines = [CSV_COLUMNS.join(",")];
    for (const row of rows) {
      const accName = row.bankAccount?.accountName ?? row.creditCard?.cardName ?? row.cashHolding?.name ?? row.accountRef ?? "";
      const fields = [row.id, row.type, row.date.toISOString().slice(0, 10), row.description, row.merchant ?? "", row.category?.name ?? "", row.currency, String(row.amount), accName, row.tags.join("|"), row.notes ?? "", row.isRecurring ? "yes" : "no", row.frequency ?? ""];
      lines.push(fields.map((value) => csvField(String(value))).join(","));
    }
    const filename = month ? `expenses-${month}.csv` : `expenses-all-${stamp}.csv`;
    return new Response(lines.join("\n"), { headers: { "Content-Type": "text/csv", "Content-Disposition": `attachment; filename="${filename}"` } });
  }

  const [banks, cards, cash, categories, budgets, transactions] = await Promise.all([
    prisma.bankAccount.findMany({ where: { userId } }),
    prisma.creditCard.findMany({ where: { userId } }),
    prisma.cashHolding.findMany({ where: { userId } }),
    prisma.expenseCategory.findMany({ where: { userId } }),
    prisma.budget.findMany({ where: { userId } }),
    prisma.expenseTransaction.findMany({
      where: { userId, ...(dateFilter ? { date: dateFilter } : {}) },
      include: {
        category: { select: { id: true, name: true, icon: true, color: true } },
        bankAccount: { select: { id: true, accountName: true } },
        creditCard: { select: { id: true, cardName: true } },
        cashHolding: { select: { id: true, name: true } },
      },
      orderBy: { date: "desc" },
    }),
  ]);

  const body = JSON.stringify({
    version: 2, exportedAt: new Date().toISOString(),
    accounts: [
      ...banks.map((b) => ({ id: `accounts:${b.id}`, name: b.accountName, kind: "DEBIT", currency: b.currency, openingBalance: Number(b.currentBalance) })),
      ...cards.map((c) => ({ id: `cards:${c.id}`, name: c.cardName, kind: "CREDIT", currency: c.currency, openingBalance: Number(c.currentBalance) })),
      ...cash.map((c) => ({ id: `cash:${c.id}`, name: c.name, kind: "CASH", currency: c.currency, openingBalance: Number(c.amount) })),
    ],
    categories: categories.map(categoryDto),
    budgets: budgets.map((row) => ({ id: row.id, name: row.name, currency: row.currency, amount: String(row.amount), period: row.period, categoryIds: row.categoryIds })),
    transactions: transactions.map(transactionDto),
  }, null, 2);
  const filename = `expenses-backup-${stamp}.json`;
  return new Response(body, { headers: { "Content-Type": "application/json", "Content-Disposition": `attachment; filename="${filename}"` } });
}

export const dynamic = "force-dynamic";
