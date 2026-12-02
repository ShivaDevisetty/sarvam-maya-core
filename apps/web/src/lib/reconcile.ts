// Statement reconciliation (B4): the sums, kept apart from the route so check:reconcile can prove them. No @/ imports.
// Money is compared in cents. Sign: a statement shows a bank account's balance as Sarvix does, and a credit card's
// amount owed as a positive number, which Sarvix keeps as a negative balance (spending lowers it), so a card's balance
// is turned round before comparing.
export const cents = (value: number) => Math.round((Number.isFinite(value) ? value : 0) * 100);

// Sarvix's balance written the way the account's statement writes it.
export function statementSide(kind: string, balance: number) {
  return kind === "CREDIT" ? -balance : balance;
}

// Statement minus Sarvix, in the account's currency: 0 means they agree to the cent.
export function difference(statementBalance: number, kind: string, appBalance: number) {
  return (cents(statementBalance) - cents(statementSide(kind, appBalance))) / 100;
}

// A confirmed period needs review once Sarvix's balance on its date no longer matches the one confirmed (an earlier
// transaction was added, changed or deleted).
export function needsReview(confirmedAppBalance: number, kind: string, appBalanceNow: number) {
  return cents(confirmedAppBalance) !== cents(statementSide(kind, appBalanceNow));
}

// Transactions that could explain a difference: the same amount, within ten days of the statement date either side
// (one after it may not have reached the statement yet). At most ten, nearest the date first.
export function candidates<T extends { amount: number; date: string }>(rows: T[], diff: number, periodEnd: string) {
  const target = Math.abs(cents(diff));
  if (!target) return [];
  const day = (key: string) => Date.parse(`${key}T00:00:00Z`) / 86_400_000;
  return rows
    .filter((row) => Math.abs(cents(row.amount)) === target && Math.abs(day(row.date) - day(periodEnd)) <= 10)
    .sort((a, b) => Math.abs(day(a.date) - day(periodEnd)) - Math.abs(day(b.date) - day(periodEnd)))
    .slice(0, 10)
    .map((row) => ({ ...row, afterStatement: row.date > periodEnd }));
}

// What to write down when a period is confirmed (ADR 0027). Confirming what is confirmed already (a second tap, a retry)
// is nothing new; anything else is, a changed balance included.
export function confirmIsNew(record: { statementBalance: number; appBalance: number } | null, statementBalance: number, appBalance: number) {
  return !record || cents(record.statementBalance) !== cents(statementBalance) || cents(record.appBalance) !== cents(appBalance);
}

// The transactions up to the period's end that were added or edited after it was confirmed, newest first, 200 at most:
// which ones and when, never what they say. One that was deleted, moved to another account or dated after the period
// leaves no row to list here; the event's two balances show its effect.
export const MAX_CHANGES = 200;
export function changesSince(rows: { id: string; createdAt: Date; updatedAt: Date }[], confirmedAt: Date) {
  return rows
    .filter((row) => row.updatedAt > confirmedAt)
    .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime())
    .slice(0, MAX_CHANGES)
    .map((row) => ({ id: row.id, action: row.createdAt > confirmedAt ? "added" : "edited", at: row.updatedAt.toISOString() }));
}
