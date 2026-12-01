import { addCalendarMonths } from "./financeMath";

export type PlanningObligation = { amount: number; daysFromToday: number };

export function obligationTotal(rows: PlanningObligation[], horizonDays: number) {
  return rows.filter((row) => row.daysFromToday >= 0 && row.daysFromToday <= horizonDays)
    .reduce((total, row) => total + Math.max(0, row.amount), 0);
}

export function safeToSpend(currentBalance: number, monthlyIncome: number, monthlySpend: number, obligations: number, days = 7) {
  const weeklyRunRate = (monthlyIncome - monthlySpend) / 4.345;
  return Math.max(0, currentBalance + weeklyRunRate * (days / 7) - obligations);
}

export function affordability(safeAmount: number, purchaseAmount: number) {
  const remaining = safeAmount - Math.max(0, purchaseAmount);
  return { affordable: remaining >= 0, remaining };
}

export function goalReserve(goals: { targetAmount: number; saved: number }[]) {
  return goals.reduce((total, goal) => total + Math.max(0, goal.targetAmount - goal.saved), 0);
}

// Finance #6, by a date: the purchase against what's safe to spend between today and that day (the obligations due in
// that window, and the observed income and spending for that many days). `days` under 1 counts as 1.
export function affordByDate(currentBalance: number, monthlyIncome: number, monthlySpend: number, rows: PlanningObligation[], purchase: number, days: number) {
  const horizon = Math.max(1, Math.round(days));
  const obligations = obligationTotal(rows, horizon);
  const safe = safeToSpend(currentBalance, monthlyIncome, monthlySpend, obligations, horizon);
  return { horizon, obligations, safe, ...affordability(safe, purchase) };
}

// Safe until payday (Cashflow › Planning, B1). One currency, dates as YYYY-MM-DD keys, money worked out in cents.
// - Balance: today's balance of the everyday accounts (debit, savings, cash), not archived. Credit cards, loans and
//   investments are left out: a card's repayment counts when it's entered as a bill.
// - Due: unpaid bills due up to and including payday (an overdue one too: it still has to be paid), and each renewal
//   of an active subscription from today to payday, repeated by its cycle. A repeating bill has no cycle of its own
//   and repeats monthly, the rule Auto Pay uses (lib/autoPay.ts, nextDate), so it can fall twice in the window; any
//   other bill counts once. A paid bill is already in the balance: it isn't counted again, nor projected (Auto Pay adds
//   the next one as its own bill).
// - Goal money: what a goal holds in one of those accounts, at most what the account holds (two goals on one account
//   don't take it twice). A goal in an account left out, or with no account, takes nothing: it isn't in the balance.
//   A transfer into a goal's account moves money between counted accounts, so it changes the result once.
// - Pay: the paycheck that ends the window isn't counted, and no other income is.
const DAY_MS = 86_400_000;
const msOf = (key: string) => Date.parse(`${key}T00:00:00Z`);
const keyOf = (ms: number) => new Date(ms).toISOString().slice(0, 10);
const cents = (value: number) => Math.round((Number.isFinite(value) ? value : 0) * 100);
export const SPENDABLE_KINDS = ["DEBIT", "SAVINGS", "CASH"];

// The first payday after today (a payday today has been paid): the day of the month, 1 to 28 as salary plans store it.
export function nextPaydayAfter(today: string, payday: number) {
  const day = String(Math.min(28, Math.max(1, Math.round(payday)))).padStart(2, "0");
  const thisMonth = `${today.slice(0, 7)}-${day}`;
  return thisMonth > today ? thisMonth : addCalendarMonths(thisMonth, 1);
}

const CYCLES: Record<string, (first: string, n: number) => string> = {
  weekly: (first, n) => keyOf(msOf(first) + n * 7 * DAY_MS),
  monthly: (first, n) => addCalendarMonths(first, n),
  quarterly: (first, n) => addCalendarMonths(first, 3 * n),
  yearly: (first, n) => addCalendarMonths(first, 12 * n),
};

// Each renewal from `from` to `to`, both included, counted on from the next renewal date (a 31st falls on the last day
// of a shorter month). An unknown cycle renews once, on its date.
export function renewalsBetween(first: string, cycle: string, from: string, to: string) {
  const step = CYCLES[cycle.toLowerCase()];
  if (!step) return first >= from && first <= to ? [first] : [];
  const dates: string[] = [];
  for (let n = 0; n < 2000; n++) {
    const date = step(first, n);
    if (date > to) break;
    if (date >= from) dates.push(date);
  }
  return dates;
}

export type PaydayInput = {
  today: string;
  payday: number | string | null; // the next payday (paySchedule.ts) or a day of the month; null when none is known
  accounts: { id: string; name: string; kind: string; balance: number; archived: boolean }[];
  bills: { name: string; amount: number; dueDate: string; paid: boolean; recurring?: boolean }[];
  subscriptions: { name: string; amount: number; nextRenewal: string; billingCycle: string; active: boolean }[];
  goals: { name: string; accountId: string | null; saved: number }[];
};
export type PaydayDue = { name: string; date: string; amount: number; kind: "bill" | "renewal"; overdue: boolean };

export function safeUntilPayday(input: PaydayInput) {
  if (input.payday === null) return null;
  const { today } = input;
  const payday = typeof input.payday === "string" ? input.payday : nextPaydayAfter(today, input.payday);
  if (payday <= today) return null; // a hand-typed payday that has passed
  const included = input.accounts.filter((account) => !account.archived && SPENDABLE_KINDS.includes(account.kind));
  const balance = included.reduce((total, account) => total + cents(account.balance), 0);

  const due: (PaydayDue & { cents: number })[] = [];
  for (const bill of input.bills) {
    const date = bill.dueDate.slice(0, 10);
    if (bill.paid || !date || date > payday) continue;
    const repeats = bill.recurring ? renewalsBetween(date, "monthly", today, payday).filter((next) => next !== date) : [];
    for (const on of [date, ...repeats]) due.push({ name: bill.name, date: on, amount: 0, cents: Math.max(0, cents(bill.amount)), kind: "bill", overdue: on < today });
  }
  for (const sub of input.subscriptions) {
    if (!sub.active || !sub.nextRenewal) continue;
    for (const date of renewalsBetween(sub.nextRenewal.slice(0, 10), sub.billingCycle, today, payday)) {
      due.push({ name: sub.name, date, amount: 0, cents: Math.max(0, cents(sub.amount)), kind: "renewal", overdue: false });
    }
  }
  due.sort((a, b) => a.date.localeCompare(b.date) || a.name.localeCompare(b.name));
  const dueTotal = due.reduce((total, row) => total + row.cents, 0);

  const held = new Map(included.map((account) => [account.id, Math.max(0, cents(account.balance))]));
  const reserves: { name: string; amount: number }[] = [];
  let reserveTotal = 0;
  for (const goal of input.goals) {
    const left = goal.accountId ? held.get(goal.accountId) : undefined;
    if (left === undefined) continue;
    const take = Math.min(left, Math.max(0, cents(goal.saved)));
    held.set(goal.accountId!, left - take);
    reserveTotal += take;
    if (take) reserves.push({ name: goal.name, amount: take / 100 });
  }

  const safe = balance - dueTotal - reserveTotal;
  return {
    payday,
    days: Math.round((msOf(payday) - msOf(today)) / DAY_MS),
    accounts: included.map((account) => ({ name: account.name, balance: account.balance })),
    balance: balance / 100,
    due: due.map(({ cents: amount, ...row }) => ({ ...row, amount: amount / 100 })),
    dueTotal: dueTotal / 100,
    reserves,
    reserveTotal: reserveTotal / 100,
    safe: safe / 100,
    shortfall: safe < 0,
    goalsWithoutAccount: input.goals.filter((goal) => !goal.accountId).length,
  };
}

// What to know before trusting Safe until payday: an everyday account with nothing recorded for over STALE_DAYS, one
// with no balance and no transactions, or none in this currency at all. A zero-balance account that was used once isn't
// stale: there's nothing in it to be wrong about.
export const STALE_DAYS = 30;
export type BalanceWarning = { kind: "none" | "empty" | "stale"; names: string[]; days?: number };
export function balanceWarnings(today: string, accounts: { name: string; kind: string; archived: boolean; balance: number; txCount: number; lastActivity?: string | null }[]): BalanceWarning[] {
  const everyday = accounts.filter((account) => !account.archived && SPENDABLE_KINDS.includes(account.kind));
  if (!everyday.length) return [{ kind: "none", names: [] }];
  const empty = everyday.filter((account) => !account.txCount && !cents(account.balance));
  const age = (key: string) => Math.round((msOf(today) - msOf(key)) / DAY_MS);
  const stale = everyday.filter((account) => cents(account.balance) && account.lastActivity && age(account.lastActivity) > STALE_DAYS);
  return [
    ...(empty.length ? [{ kind: "empty" as const, names: empty.map((account) => account.name) }] : []),
    ...(stale.length ? [{ kind: "stale" as const, names: stale.map((account) => account.name), days: Math.max(...stale.map((account) => age(account.lastActivity!))) }] : []),
  ];
}
