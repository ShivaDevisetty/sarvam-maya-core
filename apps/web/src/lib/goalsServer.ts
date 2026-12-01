import { goalSaved } from "@/lib/budgetPeriods";
import { prisma } from "@/lib/prisma";

export type Goal = Awaited<ReturnType<typeof prisma.savingsGoal.findMany>>[number];

// Every goal's saved amount in four queries, however many goals there are. An account's balance is worked out as
// accountBalance does (lib/expensesServer.ts): opening + income - expenses + transfers in - transfers out, in its currency.
export async function savedAll(userId: string, goals: Goal[]) {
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
