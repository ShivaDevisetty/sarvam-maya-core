// Auto Pay (Settings › More, from Cashew's "Auto Pay Transactions"): each morning the daily job (lib/cron.ts,
// runAutoPay) settles what's due in Cashflow: it records the expense from the account chosen in "Pay from", marks a
// scheduled bill paid (adding the next one for a repeating bill) and moves a subscription to its next billing date.
// Only items due on or after the day Auto Pay was switched on (`since`) are settled, so turning it on never replays old
// overdue bills you already paid by hand. These are the rules; no `@/` imports, so moreActions.check.ts runs them under
// plain ts-node, and Settings › More uses them for "What happens tomorrow".

export const PAID_DATES = ["due", "paid"] as const; // the expense's date: the due date, or the day Auto Pay ran
export type PaidDate = (typeof PAID_DATES)[number];
export type AutoPayPrefs = { on: boolean; repeating: boolean; subscriptions: boolean; oneOff: boolean; paidDate: PaidDate; accountId: string | null; since: string | null };
export const isPaidDate = (v: unknown): v is PaidDate => (PAID_DATES as readonly unknown[]).includes(v);

export const dayKey = (d: Date) => d.toISOString().slice(0, 10);
const inWindow = (due: string, today: string, since: string | null) => due <= today && (!since || due >= since);

// A scheduled bill Auto Pay settles today: unpaid, due between `since` and today, and of a kind that's switched on.
export function billDue(bill: { dueDate: Date; paid: boolean; recurring: boolean }, today: string, prefs: AutoPayPrefs): boolean {
  if (!prefs.on || bill.paid || !inWindow(dayKey(bill.dueDate), today, prefs.since)) return false;
  return bill.recurring ? prefs.repeating : prefs.oneOff;
}

// A subscription's date: the one Cashflow edits (nextRenewal), else the older nextBillingDate.
type SubDates = { active: boolean; autoRenew: boolean; nextBillingDate: Date | null; nextRenewal: Date | null };
export const subscriptionDate = (sub: SubDates): Date | null => sub.nextRenewal ?? sub.nextBillingDate;
export function subscriptionDue(sub: SubDates, today: string, prefs: AutoPayPrefs): boolean {
  const date = subscriptionDate(sub);
  return prefs.on && prefs.subscriptions && sub.active && sub.autoRenew && !!date && inWindow(dayKey(date), today, prefs.since);
}

// The same day n months on, kept inside the month (31 Jan + 1 month is 28 or 29 Feb), in UTC like the stored dates.
export function addMonths(date: Date, n: number): Date {
  const y = date.getUTCFullYear(), m = date.getUTCMonth() + n, d = date.getUTCDate();
  const last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m, Math.min(d, last), date.getUTCHours(), date.getUTCMinutes()));
}
// The next date by a subscription's cycle (stored lower-case: weekly, monthly, quarterly, yearly); a repeating bill,
// which has no cycle of its own, repeats monthly.
export function nextDate(date: Date, cycle: string = "monthly"): Date {
  const c = cycle.toLowerCase();
  if (c === "weekly") return new Date(date.getTime() + 7 * 86_400_000);
  return addMonths(date, c === "yearly" ? 12 : c === "quarterly" ? 3 : 1);
}

export const expenseDay = (due: Date, today: string, paidDate: PaidDate) => (paidDate === "due" ? dayKey(due) : today);
