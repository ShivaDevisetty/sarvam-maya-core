// Budget's sample data (ADR 0019 release 3): what Load sample data adds to one account, all tagged isSample so Clear
// removes exactly that. Fixed amounts (no randomness) over the 3 months before `today`. Plain logic: check:budget.

export const SAMPLE_ACCOUNTS = { checking: "Sample checking", savings: "Sample savings" } as const;
export type SampleAccount = keyof typeof SAMPLE_ACCOUNTS;

export const SAMPLE_CATEGORIES = {
  salary: { name: "Sample salary", group: "Income", isIncome: true },
  rent: { name: "Sample rent", group: "Housing", isIncome: false },
  groceries: { name: "Sample groceries", group: "Food & dining", isIncome: false },
  dining: { name: "Sample dining out", group: "Food & dining", isIncome: false },
  transport: { name: "Sample transport", group: "Transport", isIncome: false },
  fun: { name: "Sample fun", group: "Leisure", isIncome: false },
} as const;
export type SampleCategory = keyof typeof SAMPLE_CATEGORIES;

export type SampleTransaction = {
  type: "EXPENSE" | "INCOME" | "TRANSFER"; description: string; merchant: string | null; amount: number; date: string;
  account: SampleAccount; toAccount: SampleAccount | null; category: SampleCategory | null;
};

const addDays = (key: string, days: number) => { const d = new Date(`${key}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + days); return d.toISOString().slice(0, 10); };
const monthDay = (key: string, monthsBack: number, day: number) => {
  const d = new Date(`${key.slice(0, 7)}-01T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() - monthsBack);
  d.setUTCDate(day);
  return d.toISOString().slice(0, 10);
};

// Every sample transaction, oldest first, none after `today` and none more than 92 days before it.
export function sampleTransactions(today: string): SampleTransaction[] {
  const out: SampleTransaction[] = [];
  const add = (t: Omit<SampleTransaction, "merchant" | "toAccount"> & Partial<Pick<SampleTransaction, "merchant" | "toAccount">>) =>
    out.push({ merchant: null, toAccount: null, ...t });
  for (let back = 2; back >= 0; back--) {
    add({ type: "INCOME", description: "Salary", amount: 4200, date: monthDay(today, back, 1), account: "checking", category: "salary" });
    add({ type: "EXPENSE", description: "Rent", merchant: "Maple Street Apartments", amount: 1200, date: monthDay(today, back, 2), account: "checking", category: "rent" });
    add({ type: "TRANSFER", description: "Trip fund", amount: 300, date: monthDay(today, back, 3), account: "checking", toAccount: "savings", category: null });
  }
  const groceries = [86.4, 112.15, 74.9, 98.3, 120.05, 91.6, 79.25];
  const dining = [24.5, 41.8, 18.9, 55.2, 32.4, 27.75];
  const transport = [12.5, 38, 12.5, 45.6];
  for (let i = 0; i < 13; i++) {
    const start = addDays(today, -7 * (12 - i)); // weekly, the last on today
    add({ type: "EXPENSE", description: "Weekly groceries", merchant: "FreshMart", amount: groceries[i % groceries.length], date: start, account: "checking", category: "groceries" });
    add({ type: "EXPENSE", description: "Dinner out", merchant: "Little Saigon", amount: dining[i % dining.length], date: addDays(start, -2), account: "checking", category: "dining" });
    if (i % 3 === 0) add({ type: "EXPENSE", description: "Train pass top-up", merchant: "Metro Transit", amount: transport[(i / 3) % transport.length], date: addDays(start, -4), account: "checking", category: "transport" });
    if (i % 2 === 0) add({ type: "EXPENSE", description: "Weekend plans", merchant: "Cinema Royal", amount: 22 + (i % 4) * 9.5, date: addDays(start, -1), account: "checking", category: "fun" });
  }
  return out.filter((t) => t.date <= today && t.date >= addDays(today, -92)).sort((a, b) => a.date.localeCompare(b.date));
}

// Budgets, goals and the other records, relative to `today`.
export function sampleRecords(today: string) {
  return {
    budgets: [
      { name: "Sample food", amount: 600, period: "MONTHLY" as const, categories: ["groceries", "dining"] as SampleCategory[], pinned: true },
      { name: "Sample weekend fun", amount: 60, period: "WEEKLY" as const, categories: ["fun"] as SampleCategory[], pinned: false },
    ],
    goals: [
      { name: "Sample trip fund", targetAmount: 3000, startAmount: 0, account: "savings" as SampleAccount | null, targetDate: monthDay(today, -6, 1) },
      { name: "Sample new laptop", targetAmount: 1500, startAmount: 400, account: null, targetDate: null },
    ],
    subscriptions: [
      { name: "Sample streaming", amount: 15.99, billingCycle: "monthly", nextRenewal: addDays(today, 4) },
      { name: "Sample cloud storage", amount: 2.99, billingCycle: "monthly", nextRenewal: addDays(today, 18) },
    ],
    bills: [
      { name: "Sample electricity", amount: 85, dueDate: addDays(today, 5), recurring: true },
      { name: "Sample internet", amount: 60, dueDate: addDays(today, 12), recurring: true },
    ],
    loan: { lender: "Sample Auto Finance", loanType: "auto", originalAmount: 12000, currentBalance: 8400, monthlyPayment: 320 },
    owed: [
      { direction: "RECEIVABLE" as const, person: "Sample: Alex", description: "Concert tickets", amount: 120 },
      { direction: "PAYABLE" as const, person: "Sample: Priya", description: "Dinner", amount: 45 },
    ],
  };
}

// How many records Load adds, for the quota checks before anything is written.
export function sampleCounts(today: string) {
  const r = sampleRecords(today);
  return { transactions: sampleTransactions(today).length, budgetRecords: r.budgets.length + r.goals.length + r.subscriptions.length + r.bills.length + 1 + r.owed.length };
}
