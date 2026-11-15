import { NextRequest, NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { budgetSchema, type BudgetDto } from "@/lib/expensesTypes";
import { bad, getExpensesUser, log, zodMessage } from "@/lib/expensesServer";
import { currentWindow, isDateKey, recentWindows, spentIn, type Window } from "@/lib/budgetPeriods";
import { toDisplayPrefs, weekStart } from "@/lib/display";
import { checkBudgetRecordQuota } from "@/lib/quotas";

// Budgets (ADR 0019): a limit for a weekly, monthly or custom period over some spending categories, or over all
// spending when there are none. GET gives each one's current period and the 6 before it (a custom budget, its own).
const HISTORY = 6;
const day = (key: string) => new Date(`${key}T00:00:00Z`);
const key = (date: Date | null) => (date ? date.toISOString().slice(0, 10) : null);
const include = { categories: { select: { id: true } } } as const;
type Row = Prisma.ExpenseBudgetGetPayload<{ include: typeof include }>;

function windowsOf(row: Row, today: string, firstDay: number) {
  const current = currentWindow(row.period, today, firstDay, { start: key(row.startDate), end: key(row.endDate) });
  return recentWindows(row.period, current, HISTORY);
}

// The categories, all the account's own spending ones (or ones the budget already has, should one have become an
// income category since); null if any isn't.
async function ownSpendingCategories(userId: string, ids: string[], already: string[] = []) {
  const unique = [...new Set(ids)];
  if (!unique.length) return [];
  const found = await prisma.expenseCategory.findMany({ where: { userId, id: { in: unique }, OR: [{ isIncome: false }, { id: { in: already } }] }, select: { id: true } });
  return found.length === unique.length ? unique : null;
}

// GET /api/expenses/budgets?today=YYYY-MM-DD (the browser's day; the server's UTC day otherwise)
export async function GET(req: NextRequest) {
  const auth = await getExpensesUser();
  if (auth.error) return auth.error;
  const userId = auth.userId!;
  const asked = req.nextUrl.searchParams.get("today");
  const today = isDateKey(asked) ? asked : new Date().toISOString().slice(0, 10);

  const [rows, user] = await Promise.all([
    prisma.expenseBudget.findMany({ where: { userId }, include, orderBy: [{ pinned: "desc" }, { sortOrder: "asc" }, { createdAt: "asc" }] }),
    prisma.user.findUnique({ where: { id: userId }, select: { preferences: true, dateFormat: true } }),
  ]);
  const firstDay = weekStart(toDisplayPrefs((user?.preferences as { display?: unknown } | null)?.display).firstDay, user?.dateFormat ?? "DD/MM/YYYY");
  if (!rows.length) return NextResponse.json([]);
  const windows = new Map(rows.map((row) => [row.id, windowsOf(row, today, firstDay)]));

  // Weekly and monthly budgets: one read of the expenses their periods cover (6 months at most), grouped in code
  // (lib/budgetPeriods.ts). A custom budget can span years, so each of those is one SQL total instead.
  const recurring = rows.filter((row) => row.period !== "CUSTOM").flatMap((row) => windows.get(row.id)!);
  const byCurrency = new Map<string, { date: string; amount: number; categoryId: string | null }[]>();
  if (recurring.length) {
    const from = recurring.reduce((min, w) => (w.start < min ? w.start : min), recurring[0].start);
    const to = recurring.reduce((max, w) => (w.end > max ? w.end : max), recurring[0].end);
    const spending = await prisma.expenseTransaction.findMany({
      where: { userId, type: "EXPENSE", date: { gte: day(from), lte: day(to) } },
      select: { date: true, amount: true, categoryId: true, currency: true },
    });
    for (const tx of spending) {
      const list = byCurrency.get(tx.currency) ?? [];
      list.push({ date: key(tx.date)!, amount: Number(tx.amount), categoryId: tx.categoryId });
      byCurrency.set(tx.currency, list);
    }
  }
  const customSpent = new Map(await Promise.all(rows.filter((row) => row.period === "CUSTOM").map(async (row) => {
    const w = windows.get(row.id)![0];
    const ids = row.categories.map((c) => c.id);
    const total = await prisma.expenseTransaction.aggregate({
      where: { userId, type: "EXPENSE", currency: row.currency, date: { gte: day(w.start), lte: day(w.end) }, ...(ids.length ? { categoryId: { in: ids } } : {}) },
      _sum: { amount: true },
    });
    return [row.id, Number(total._sum.amount ?? 0)] as const;
  })));

  return NextResponse.json(rows.map((row) => {
    const categoryIds = row.categories.map((c) => c.id);
    const rowsInCurrency = byCurrency.get(row.currency) ?? [];
    const history = windows.get(row.id)!.map((w: Window) => ({ ...w, spent: row.period === "CUSTOM" ? customSpent.get(row.id) ?? 0 : spentIn(rowsInCurrency, categoryIds, w) }));
    return dto(row, history);
  }));
}

function dto(row: Row, history: BudgetDto["history"]): BudgetDto {
  return {
    id: row.id, name: row.name, categoryIds: row.categories.map((c) => c.id), currency: row.currency, amount: String(row.amount),
    period: row.period, startDate: key(row.startDate), endDate: key(row.endDate), pinned: row.pinned,
    current: history[history.length - 1], history,
  };
}

function fields(data: ReturnType<typeof budgetSchema.parse>) {
  const custom = data.period === "CUSTOM";
  return {
    name: data.name, currency: data.currency, amount: data.amount, period: data.period, pinned: data.pinned,
    startDate: custom && data.startDate ? day(data.startDate) : null, endDate: custom && data.endDate ? day(data.endDate) : null,
  };
}

// POST /api/expenses/budgets - add one
export async function POST(req: NextRequest) {
  const auth = await getExpensesUser();
  if (auth.error) return auth.error;
  const userId = auth.userId!;

  const quota = await checkBudgetRecordQuota(userId);
  if (!quota.allowed) return bad(quota.error, 403);
  const parsed = budgetSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return bad(zodMessage(parsed.error));
  const categoryIds = await ownSpendingCategories(userId, parsed.data.categoryIds);
  if (!categoryIds) return bad("Pick your own spending categories");

  const row = await prisma.expenseBudget.create({ data: { userId, ...fields(parsed.data), categories: { connect: categoryIds.map((id) => ({ id })) } }, include });
  await log(userId, "created", row.id, `Added budget ${row.name}`);
  return NextResponse.json({ id: row.id }, { status: 201 }); // the list (GET) carries its periods
}

// PATCH /api/expenses/budgets { id, ...the whole budget }
export async function PATCH(req: NextRequest) {
  const auth = await getExpensesUser();
  if (auth.error) return auth.error;
  const userId = auth.userId!;

  const body = await req.json().catch(() => null);
  if (!body || typeof body.id !== "string") return bad("id is required");
  const existing = await prisma.expenseBudget.findFirst({ where: { id: body.id, userId }, select: { id: true, categories: { select: { id: true } } } });
  if (!existing) return bad("Not found", 404);
  const parsed = budgetSchema.safeParse(body);
  if (!parsed.success) return bad(zodMessage(parsed.error));
  const categoryIds = await ownSpendingCategories(userId, parsed.data.categoryIds, existing.categories.map((c) => c.id));
  if (!categoryIds) return bad("Pick your own spending categories");

  const row = await prisma.expenseBudget.update({ where: { id: existing.id }, data: { ...fields(parsed.data), categories: { set: categoryIds.map((id) => ({ id })) } }, include });
  await log(userId, "updated", row.id, `Updated budget ${row.name}`);
  return NextResponse.json({ id: row.id });
}

// DELETE /api/expenses/budgets?id=...
export async function DELETE(req: NextRequest) {
  const auth = await getExpensesUser();
  if (auth.error) return auth.error;
  const userId = auth.userId!;

  const id = req.nextUrl.searchParams.get("id");
  if (!id) return bad("id is required");

  const existing = await prisma.expenseBudget.findFirst({ where: { id, userId } });
  if (!existing) return bad("Not found", 404);

  await prisma.expenseBudget.delete({ where: { id } });
  await log(userId, "deleted", id, `Removed budget ${existing.name}`);
  return NextResponse.json({ ok: true });
}
