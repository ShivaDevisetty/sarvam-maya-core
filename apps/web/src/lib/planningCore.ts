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
