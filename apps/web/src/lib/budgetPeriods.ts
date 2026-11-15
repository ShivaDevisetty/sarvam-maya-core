// Budget periods and goal progress (ADR 0019 release 2). Plain logic on YYYY-MM-DD keys, no time zones: the browser
// sends its own today. Relative imports only: npm run check:budget.

export type BudgetPeriod = "WEEKLY" | "MONTHLY" | "CUSTOM";
export type Window = { start: string; end: string }; // the first and last day, both included

const toDate = (key: string) => new Date(`${key}T00:00:00Z`);
const toKey = (date: Date) => date.toISOString().slice(0, 10);
const addDays = (key: string, days: number) => { const d = toDate(key); d.setUTCDate(d.getUTCDate() + days); return toKey(d); };
export const isDateKey = (value: unknown): value is string =>
  typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) && toKey(toDate(value)) === value;

// The period that holds `today`. Weeks start on `weekStart` (0 Sunday, 1 Monday, 6 Saturday, lib/display.ts).
export function currentWindow(period: BudgetPeriod, today: string, weekStart: number, custom?: { start: string | null; end: string | null }): Window {
  if (period === "CUSTOM") return { start: custom?.start ?? today, end: custom?.end ?? custom?.start ?? today };
  if (period === "WEEKLY") {
    const back = (toDate(today).getUTCDay() - weekStart + 7) % 7;
    const start = addDays(today, -back);
    return { start, end: addDays(start, 6) };
  }
  const start = `${today.slice(0, 7)}-01`;
  const next = toDate(start); next.setUTCMonth(next.getUTCMonth() + 1);
  return { start, end: addDays(toKey(next), -1) };
}

// The `count` periods up to and including `window`, oldest first. A custom budget has only its own.
export function recentWindows(period: BudgetPeriod, window: Window, count: number): Window[] {
  if (period === "CUSTOM") return [window];
  const out: Window[] = [window];
  while (out.length < count) {
    const first = out[0];
    if (period === "WEEKLY") out.unshift({ start: addDays(first.start, -7), end: addDays(first.start, -1) });
    else {
      const start = toDate(first.start); start.setUTCMonth(start.getUTCMonth() - 1);
      out.unshift({ start: toKey(start), end: addDays(first.start, -1) });
    }
  }
  return out;
}

// Spending in a window: expenses in the budget's categories, or in any category when it lists none.
export function spentIn(rows: { date: string; amount: number; categoryId: string | null }[], categoryIds: string[], window: Window) {
  const only = categoryIds.length ? new Set(categoryIds) : null;
  return rows.reduce((sum, row) => (row.date >= window.start && row.date <= window.end && (!only || (row.categoryId !== null && only.has(row.categoryId))) ? sum + row.amount : sum), 0);
}

export const budgetStatus = (spent: number, limit: number) => {
  const pct = limit > 0 ? (spent / limit) * 100 : 0;
  return pct > 100 ? "over" : pct > 85 ? "close" : "ok";
};

// A goal's saved amount: the linked account's balance; else the starting amount plus the linked category's
// transactions; else the starting amount alone.
export function goalSaved(goal: { startAmount: number; accountBalance: number | null; categoryTotal: number | null }) {
  if (goal.accountBalance !== null) return goal.accountBalance;
  if (goal.categoryTotal !== null) return goal.startAmount + goal.categoryTotal;
  return goal.startAmount;
}
