import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { accountDto, categoryDto, getExpensesUser, openRef, transactionDto } from "@/lib/expensesServer";
import { csvCell } from "@/lib/csvCell";

const CSV_COLUMNS = ["id", "type", "date", "description", "merchant", "category", "currency", "amount", "account", "tags", "notes", "recurring", "frequency", "paymentMethod", "paymentApp"] as const;

// GET /api/expenses/export?format=json|csv&month=YYYY-MM&references=1 (payment references only when asked for)
export async function GET(req: NextRequest) {
  const auth = await getExpensesUser();
  if (auth.error) return auth.error;
  const userId = auth.userId!;
  const params = req.nextUrl.searchParams;
  const format = params.get("format") === "csv" ? "csv" : "json";
  const month = params.get("month");
  const tag = params.get("tag");
  const from = params.get("from");
  const to = params.get("to");
  const category = params.get("category");
  const references = params.get("references") === "1";
  const stamp = new Date().toISOString().slice(0, 10);

  const isDay = (value: string | null) => value === null || (/^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(new Date(value).getTime()));
  if (!isDay(from) || !isDay(to)) return Response.json({ error: "from and to must be dates (YYYY-MM-DD)" }, { status: 400 });

  let dateFilter: { gte?: Date; lte?: Date; lt?: Date } | undefined = undefined;
  if (from || to) {
    dateFilter = {
      ...(from ? { gte: new Date(from) } : {}),
      ...(to ? { lte: new Date(to) } : {}),
    };
  } else if (month && /^\d{4}-\d{2}$/.test(month)) {
    const start = new Date(`${month}-01T00:00:00.000Z`);
    const end = new Date(start);
    end.setUTCMonth(end.getUTCMonth() + 1);
    dateFilter = { gte: start, lt: end };
  }

  const whereClause = {
    userId,
    ...(dateFilter ? { date: dateFilter } : {}),
    ...(tag ? { tags: { has: tag } } : {}),
    ...(category ? { category: { name: { equals: category, mode: "insensitive" as const } } } : {}),
  };

  if (format === "csv") {
    const rows = await prisma.expenseTransaction.findMany({
      where: whereClause,
      include: { category: { select: { name: true } }, account: { select: { name: true } } },
      orderBy: { date: "desc" },
    });
    const lines = [[...CSV_COLUMNS, ...(references ? ["paymentReference"] : [])].join(",")];
    for (const row of rows) {
      const fields = [row.id, row.type, row.date.toISOString().slice(0, 10), row.description, row.merchant ?? "", row.category?.name ?? "", row.currency, row.amount, row.account.name, row.tags.join("|"), row.notes ?? "", row.isRecurring ? "yes" : "no", row.frequency ?? "", row.paymentMethod ?? "", row.paymentApp ?? "", ...(references ? [openRef(row.paymentRefEnc) ?? ""] : [])];
      // csvCell neutralises formula-looking text (OWASP CSV injection); the amount stays a number.
      lines.push(fields.map(csvCell).join(","));
    }
    const tagLabel = tag ? `-${tag.replace(/[^a-zA-Z0-9_-]/g, "")}` : "";
    const filename = month ? `expenses-${month}${tagLabel}.csv` : `expenses-export-${stamp}${tagLabel}.csv`;
    return new Response(lines.join("\n"), { headers: { "Content-Type": "text/csv", "Content-Disposition": `attachment; filename="${filename}"` } });
  }

  const [accounts, categories, budgets, goals, transactions] = await Promise.all([
    prisma.expenseAccount.findMany({ where: { userId } }),
    prisma.expenseCategory.findMany({ where: { userId } }),
    prisma.expenseBudget.findMany({ where: { userId }, include: { categories: { select: { id: true } } } }),
    prisma.savingsGoal.findMany({ where: { userId } }),
    prisma.expenseTransaction.findMany({ where: whereClause, include: { category: { select: { id: true, name: true, icon: true, color: true } }, account: { select: { id: true, name: true, icon: true, color: true } }, toAccount: { select: { id: true, name: true, icon: true, color: true } } }, orderBy: { date: "desc" } }),
  ]);

  const body = JSON.stringify({
    version: 1, exportedAt: new Date().toISOString(),
    accounts: accounts.map((row) => accountDto(row, null)),
    categories: categories.map(categoryDto),
    budgets: budgets.map((row) => ({ id: row.id, name: row.name, categoryIds: row.categories.map((c) => c.id), currency: row.currency, amount: String(row.amount), period: row.period, startDate: row.startDate, endDate: row.endDate, pinned: row.pinned })),
    goals: goals.map((row) => ({ id: row.id, name: row.name, targetAmount: String(row.targetAmount), startAmount: String(row.startAmount), currency: row.currency, targetDate: row.targetDate, accountId: row.accountId, categoryId: row.categoryId })),
    transactions: transactions.map((row) => ({ ...transactionDto(row), ...(references ? { paymentRef: openRef(row.paymentRefEnc) } : {}) })),
  }, null, 2);
  const filename = `expenses-backup-${stamp}.json`;
  return new Response(body, { headers: { "Content-Type": "application/json", "Content-Disposition": `attachment; filename="${filename}"` } });
}

export const dynamic = "force-dynamic";
