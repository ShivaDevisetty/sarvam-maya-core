import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { goalSchema, type GoalDto } from "@/lib/expensesTypes";
import { bad, getExpensesUser, iconColorFor, log, zodMessage } from "@/lib/expensesServer";
import { goalSaved } from "@/lib/budgetPeriods";
import { checkBudgetRecordQuota } from "@/lib/quotas";

// Savings goals (ADR 0019). Saved so far: the linked account's balance; else the starting amount plus every
// transaction in the linked category (same currency); else the starting amount (lib/budgetPeriods.ts goalSaved).
const day = (key: string) => new Date(`${key}T00:00:00Z`);
const key = (date: Date | null) => (date ? date.toISOString().slice(0, 10) : null);
type Goal = Awaited<ReturnType<typeof prisma.savingsGoal.findMany>>[number];

// Every goal's saved amount in four queries, however many goals there are. An account's balance is worked out as
// accountBalance does (lib/expensesServer.ts): opening + income - expenses + transfers in - transfers out, in its currency.
async function savedAll(userId: string, goals: Goal[]) {
  if (!goals.length) return [];
  const accountIds = [...new Set(goals.flatMap((g) => (g.accountId ? [g.accountId] : [])))];
  const categoryIds = [...new Set(goals.flatMap((g) => (!g.accountId && g.categoryId ? [g.categoryId] : [])))];
  const [accounts, moves, transfersIn, byCategory] = await Promise.all([
    prisma.expenseAccount.findMany({ where: { userId, id: { in: accountIds } }, select: { id: true, currency: true, openingBalance: true } }),
    prisma.expenseTransaction.groupBy({ by: ["accountId", "type", "currency"], where: { userId, accountId: { in: accountIds } }, _sum: { amount: true } }),
    prisma.expenseTransaction.groupBy({ by: ["toAccountId", "currency"], where: { userId, type: "TRANSFER", toAccountId: { in: accountIds } }, _sum: { amount: true } }),
    prisma.expenseTransaction.groupBy({ by: ["categoryId", "currency"], where: { userId, categoryId: { in: categoryIds } }, _sum: { amount: true } }),
  ]);
  const sum = (value: unknown) => Number(value ?? 0);
  const balances = new Map(accounts.map((account) => {
    const own = (type: string) => sum(moves.find((m) => m.accountId === account.id && m.type === type && m.currency === account.currency)?._sum.amount);
    const incoming = sum(transfersIn.find((t) => t.toAccountId === account.id && t.currency === account.currency)?._sum.amount);
    return [account.id, sum(account.openingBalance) + own("INCOME") - own("EXPENSE") + incoming - own("TRANSFER")];
  }));
  return goals.map((goal) => {
    const accountBalance = goal.accountId ? balances.get(goal.accountId) ?? null : null;
    const categoryTotal = accountBalance === null && goal.categoryId
      ? sum(byCategory.find((c) => c.categoryId === goal.categoryId && c.currency === goal.currency)?._sum.amount)
      : null;
    return goalSaved({ startAmount: Number(goal.startAmount), accountBalance, categoryTotal });
  });
}

const dto = (goal: Goal, savedSoFar: number): GoalDto => ({
  id: goal.id, name: goal.name, targetAmount: String(goal.targetAmount), startAmount: String(goal.startAmount), currency: goal.currency,
  targetDate: key(goal.targetDate), accountId: goal.accountId, categoryId: goal.categoryId, icon: goal.icon, color: goal.color, saved: savedSoFar,
});

// The links must be the account's own; a linked account must be in the goal's currency.
async function linksProblem(userId: string, data: { currency: string; accountId?: string | null; categoryId?: string | null }) {
  if (data.accountId) {
    const account = await prisma.expenseAccount.findFirst({ where: { id: data.accountId, userId }, select: { currency: true } });
    if (!account) return "That account does not belong to you";
    if (account.currency !== data.currency) return "Link an account in the goal's currency";
  }
  if (data.categoryId && !(await prisma.expenseCategory.findFirst({ where: { id: data.categoryId, userId }, select: { id: true } }))) return "That category does not belong to you";
  return null;
}

// GET /api/expenses/goals
export async function GET() {
  const auth = await getExpensesUser();
  if (auth.error) return auth.error;
  const userId = auth.userId!;
  const goals = await prisma.savingsGoal.findMany({ where: { userId }, orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }], take: 200 });
  const saved = await savedAll(userId, goals);
  return NextResponse.json(goals.map((goal, i) => dto(goal, saved[i])));
}

// POST /api/expenses/goals - add one
export async function POST(req: NextRequest) {
  const auth = await getExpensesUser();
  if (auth.error) return auth.error;
  const userId = auth.userId!;

  const quota = await checkBudgetRecordQuota(userId);
  if (!quota.allowed) return bad(quota.error, 403);
  const parsed = goalSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return bad(zodMessage(parsed.error));
  const data = parsed.data;
  const problem = await linksProblem(userId, data);
  if (problem) return bad(problem);

  const goal = await prisma.savingsGoal.create({
    data: {
      userId, name: data.name, targetAmount: data.targetAmount, startAmount: data.startAmount, currency: data.currency,
      targetDate: data.targetDate ? day(data.targetDate) : null, accountId: data.accountId ?? null, categoryId: data.categoryId ?? null,
      icon: data.icon ?? "piggy-bank", color: iconColorFor(data.name, data.icon, data.color).color,
    },
  });
  await log(userId, "created", goal.id, `Added goal ${goal.name}`);
  return NextResponse.json(dto(goal, (await savedAll(userId, [goal]))[0]), { status: 201 });
}

// PATCH /api/expenses/goals { id, ...the whole goal }
export async function PATCH(req: NextRequest) {
  const auth = await getExpensesUser();
  if (auth.error) return auth.error;
  const userId = auth.userId!;

  const body = await req.json().catch(() => null);
  if (!body || typeof body.id !== "string") return bad("id is required");
  const existing = await prisma.savingsGoal.findFirst({ where: { id: body.id, userId } });
  if (!existing) return bad("Not found", 404);
  const parsed = goalSchema.safeParse(body);
  if (!parsed.success) return bad(zodMessage(parsed.error));
  const data = parsed.data;
  const problem = await linksProblem(userId, data);
  if (problem) return bad(problem);

  const goal = await prisma.savingsGoal.update({
    where: { id: existing.id },
    data: {
      name: data.name, targetAmount: data.targetAmount, startAmount: data.startAmount, currency: data.currency,
      targetDate: data.targetDate ? day(data.targetDate) : null, accountId: data.accountId ?? null, categoryId: data.categoryId ?? null,
      ...(data.icon ? { icon: data.icon } : {}), ...(data.color ? { color: data.color } : {}),
    },
  });
  await log(userId, "updated", goal.id, `Updated goal ${goal.name}`);
  return NextResponse.json(dto(goal, (await savedAll(userId, [goal]))[0]));
}

// DELETE /api/expenses/goals?id=...
export async function DELETE(req: NextRequest) {
  const auth = await getExpensesUser();
  if (auth.error) return auth.error;
  const userId = auth.userId!;

  const id = req.nextUrl.searchParams.get("id");
  if (!id) return bad("id is required");
  const existing = await prisma.savingsGoal.findFirst({ where: { id, userId } });
  if (!existing) return bad("Not found", 404);

  await prisma.savingsGoal.delete({ where: { id } });
  await log(userId, "deleted", id, `Removed goal ${existing.name}`);
  return NextResponse.json({ ok: true });
}
