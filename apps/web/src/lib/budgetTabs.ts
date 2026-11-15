// Budget's tabs (ADR 0019), and where Spending's old /expenses links land. Plain logic: npm run check:budget.
// Goals joins the list in phase 2, with its table.
export const BUDGET_TABS = ["home", "transactions", "budgets", "all-spending", "subscriptions", "scheduled", "loans", "accounts"] as const;
export type BudgetTab = (typeof BUDGET_TABS)[number];

// Spending's tab names. Categories and Export became views on Transactions, opened from its header.
const OLD_TABS: Record<string, { tab: BudgetTab; view?: "categories" | "export" }> = {
  overview: { tab: "home" },
  budget: { tab: "budgets" },
  reports: { tab: "all-spending" },
  categories: { tab: "transactions", view: "categories" },
  export: { tab: "transactions", view: "export" },
};

// The tab (and view) a ?tab= value asks for, old names included; null for anything else.
export function askedBudgetTab(asked: string | null | undefined): { tab: BudgetTab; view?: "categories" | "export" } | null {
  if (!asked) return null;
  if ((BUDGET_TABS as readonly string[]).includes(asked)) return { tab: asked as BudgetTab };
  return OLD_TABS[asked] ?? null;
}

// /expenses?… → the same place in /budget, keeping its other parameters (month, currency, open, action).
export function budgetHrefFor(params: URLSearchParams): string {
  const next = new URLSearchParams(params);
  const asked = askedBudgetTab(next.get("tab"));
  next.delete("tab");
  if (asked) {
    next.set("tab", asked.tab);
    if (asked.view) next.set("view", asked.view);
  }
  const query = next.toString();
  return query ? `/budget?${query}` : "/budget";
}
