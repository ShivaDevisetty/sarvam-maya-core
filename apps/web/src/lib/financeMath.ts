// Deterministic finance calculations. Amounts are integer minor units at the boundary;
// persisted records remain owned by Cashflow/Wealth and are never copied here.

export type GoalPurchaseInput = { targetMinor: number; savedMinor: number; purchaseMinor: number; monthlyContributionMinor: number; targetDate: string | null; today: string };
export type GoalPurchaseResult = { remainingMinor: number; afterPurchaseMinor: number; delayMonths: number | null; targetDateAfter: string | null; reason: string | null };

export function minor(value: number) { return Math.round(value); }
export function convertMinor(amountMinor: number, rate: number, targetDecimals = 2) {
  if (!Number.isFinite(amountMinor) || !Number.isFinite(rate) || rate < 0) return null;
  return Math.round((amountMinor / 100) * rate * 10 ** targetDecimals);
}
export function addCalendarMonths(dateKey: string, months: number) {
  const [year, month, day] = dateKey.split("-").map(Number);
  const first = new Date(Date.UTC(year, month - 1 + months, 1));
  const lastDay = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  first.setUTCDate(Math.min(day, lastDay));
  return first.toISOString().slice(0, 10);
}
function monthsUntil(from: string, to: string) {
  const [fy, fm, fd] = from.split("-").map(Number), [ty, tm, td] = to.split("-").map(Number);
  return Math.max(0, (ty - fy) * 12 + (tm - fm) - (td < fd ? 1 : 0));
}
export function goalPurchaseImpact(input: GoalPurchaseInput): GoalPurchaseResult {
  const target = Math.max(0, minor(input.targetMinor)), saved = Math.max(0, minor(input.savedMinor)), purchase = Math.max(0, minor(input.purchaseMinor)), contribution = Math.max(0, minor(input.monthlyContributionMinor));
  const before = Math.max(0, target - saved), afterSaved = Math.max(0, saved - purchase), after = Math.max(0, target - afterSaved);
  if (contribution === 0) return { remainingMinor: before, afterPurchaseMinor: after, delayMonths: after === 0 ? 0 : null, targetDateAfter: after === 0 && input.targetDate ? input.targetDate : null, reason: after === 0 ? null : "Add a recurring contribution to estimate the delay." };
  const beforeMonths = Math.ceil(before / contribution), afterMonths = Math.ceil(after / contribution);
  return { remainingMinor: before, afterPurchaseMinor: after, delayMonths: Math.max(0, afterMonths - beforeMonths), targetDateAfter: input.targetDate ? addCalendarMonths(input.today, afterMonths) : null, reason: null };
}
export function sinkingFundMonthlyNeed(targetMinor: number, savedMinor: number, dueDate: string, today: string) {
  const months = monthsUntil(today, dueDate), remaining = Math.max(0, minor(targetMinor) - Math.max(0, minor(savedMinor)));
  if (remaining === 0) return { remainingMinor: 0, months, monthlyMinor: 0 };
  if (months === 0) return { remainingMinor: remaining, months, monthlyMinor: remaining };
  return { remainingMinor: remaining, months, monthlyMinor: Math.ceil(remaining / months) };
}
export type DebtInput = { name: string; balanceCents: number; aprBps: number; minimumCents: number };
export type DebtStrategyResult = { strategy: "snowball" | "avalanche"; months: number; interestCents: number; remainingCents: number };
function simulateDebts(input: DebtInput[], extraCents: number, strategy: DebtStrategyResult["strategy"]): DebtStrategyResult {
  const debts = input.map((debt) => ({ ...debt, balanceCents: Math.max(0, Math.round(debt.balanceCents)), aprBps: Math.max(0, Math.round(debt.aprBps)), minimumCents: Math.max(0, Math.round(debt.minimumCents)) }));
  let interestCents = 0, months = 0;
  while (debts.some((debt) => debt.balanceCents > 0) && months < 600) {
    months += 1;
    for (const debt of debts) { const interest = Math.round(debt.balanceCents * debt.aprBps / 120000); debt.balanceCents += interest; interestCents += interest; }
    let available = Math.max(0, Math.round(extraCents));
    for (const debt of debts) {
      if (debt.balanceCents <= 0) { available += debt.minimumCents; continue; } // a paid-off debt's minimum rolls over
      const payment = Math.min(debt.balanceCents, debt.minimumCents);
      debt.balanceCents -= payment;
      available += Math.max(0, debt.minimumCents - payment);
    }
    const ordered = debts.filter((debt) => debt.balanceCents > 0).sort((a, b) => strategy === "snowball" ? a.balanceCents - b.balanceCents : b.aprBps - a.aprBps || a.balanceCents - b.balanceCents);
    for (const debt of ordered) { const payment = Math.min(debt.balanceCents, available); debt.balanceCents -= payment; available = Math.max(0, available - payment); }
  }
  return { strategy, months, interestCents, remainingCents: debts.reduce((sum, debt) => sum + debt.balanceCents, 0) };
}
export function compareDebtStrategies(debts: DebtInput[], extraCents: number) { return { snowball: simulateDebts(debts, extraCents, "snowball"), avalanche: simulateDebts(debts, extraCents, "avalanche") }; }
