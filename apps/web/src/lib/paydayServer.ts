import { accountBalance } from "@/lib/expensesServer";
import { CADENCE_LABEL, nextPayday, scheduleOf, setAside } from "@/lib/paySchedule";
import { balanceWarnings, safeUntilPayday } from "@/lib/planningCore";
import { readSalaryPlans } from "@/lib/planningPreferences";
import { savedAll } from "@/lib/goalsServer";
import { prisma } from "@/lib/prisma";

const key = (date: Date | null) => (date ? date.toISOString().slice(0, 10) : "");

// Safe until payday worked out on the server, for the phone app (GET /api/finance/planning?currency=&today=): the same
// rules and the same records as the web's Planning screen, every query the account holder's own.
export async function paydayFor(userId: string, preferences: unknown, currency: string, today: string) {
  const { salaryPlans } = readSalaryPlans(preferences);
  const plan = salaryPlans.find((item) => item.active) ?? salaryPlans[0] ?? null;
  const schedule = plan ? scheduleOf(plan) : null;
  const [accounts, bills, subscriptions, goals, sent, received] = await Promise.all([
    prisma.expenseAccount.findMany({ where: { userId, currency: currency as never }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }] }),
    prisma.bill.findMany({ where: { userId, currency, paid: false } }),
    prisma.subscription.findMany({ where: { userId, currency, active: true } }),
    prisma.savingsGoal.findMany({ where: { userId, currency: currency as never }, orderBy: { createdAt: "asc" } }),
    prisma.expenseTransaction.groupBy({ by: ["accountId"], where: { userId, currency: currency as never }, _count: true, _max: { date: true } }),
    prisma.expenseTransaction.groupBy({ by: ["toAccountId"], where: { userId, currency: currency as never, toAccountId: { not: null } }, _max: { date: true } }),
  ]);
  const balances = await Promise.all(accounts.map((account) => accountBalance(userId, account)));
  const saved = await savedAll(userId, goals);
  const own = accounts.map((account, i) => {
    const out = sent.find((row) => row.accountId === account.id);
    const last = [out?._max.date, received.find((row) => row.toAccountId === account.id)?._max.date].map((date) => key(date ?? null)).sort().pop();
    return { id: account.id, name: account.name, kind: account.kind as string, archived: account.archived, balance: balances[i], txCount: out?._count ?? 0, lastActivity: last || null };
  });
  const payday = schedule ? nextPayday(schedule, today) : null;
  return {
    currency, today, payday, cadence: schedule ? CADENCE_LABEL[schedule.cadence] : null,
    safe: safeUntilPayday({
      today, payday, accounts: own,
      bills: bills.map((bill) => ({ name: bill.name, amount: Number(bill.amount), dueDate: key(bill.dueDate), paid: bill.paid, recurring: bill.recurring })),
      subscriptions: subscriptions.map((sub) => ({ name: sub.name, amount: Number(sub.amount), nextRenewal: key(sub.nextRenewal ?? sub.nextBillingDate), billingCycle: sub.billingCycle, active: sub.active })),
      goals: goals.map((goal, i) => ({ name: goal.name, accountId: goal.accountId, saved: saved[i] })),
    }),
    warnings: balanceWarnings(today, own),
    setAsides: schedule ? goals.flatMap((goal, i) => {
      if (!goal.targetDate) return [];
      const need = setAside(Math.round(Number(goal.targetAmount) * 100), Math.round(saved[i] * 100), key(goal.targetDate), today, schedule);
      return need.leftMinor ? [{ name: goal.name, targetDate: key(goal.targetDate), left: need.leftMinor / 100, paydays: need.paydays, perPayday: need.perPaydayMinor === null ? null : need.perPaydayMinor / 100 }] : [];
    }) : [],
  };
}
