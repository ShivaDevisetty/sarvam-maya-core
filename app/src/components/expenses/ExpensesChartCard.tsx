"use client";

import { StyleChartCard, type ChartCell } from "@/components/charts/StyleChartCard";
import { useChartStyle } from "@/components/charts/useChartStyle";
import type { Currency, CurrencySummary } from "@/lib/expensesClient";
import type { CategoryDto, TransactionDto } from "@/lib/expensesTypes";

const monthLabel = (month: string) => new Date(`${month}-01T00:00:00Z`).toLocaleDateString(undefined, { month: "short", timeZone: "UTC" });
const pctText = (value: number) => `${Math.round(value * 100)}%`;
const GROUP_COLORS = ["#5b6b7f", "#00b37e", "#ff6b2c", "#2b8fff", "#ffa416", "#ff3d8b", "#18c9a8", "#c2185b"];

// Everything here comes from what the page already loads: /api/expenses/summary, the category list and this
// month's transactions. No API or schema change. The line style reads transaction totals by month, so unlike
// Banking it needs no snapshot table.
function cellFor(currency: Currency, summary: CurrencySummary, categories: CategoryDto[], transactions: TransactionDto[], month: string): ChartCell {
  const { byCategory, budgets, totals, trend, average } = summary;
  const spent = totals.expense;

  const budgetLimit = budgets.reduce((s, b) => s + b.limit, 0), budgetSpent = budgets.reduce((s, b) => s + b.spent, 0);
  const budgetUsed = budgetLimit ? budgetSpent / budgetLimit : 0;
  const vsAverage = average.average ? spent / average.average : 0;
  const savingsRate = totals.income > 0 ? Math.max(0, (totals.income - spent) / totals.income) : 0;
  const recurringSpend = transactions.filter((t) => t.currency === currency && t.type === "EXPENSE" && t.isRecurring && t.date.startsWith(month)).reduce((s, t) => s + Number(t.amount), 0);
  const largest = byCategory[0]?.total ?? 0;
  const budgetedIds = new Set(budgets.map((b) => b.categoryId));
  const budgetedSpend = byCategory.filter((c) => budgetedIds.has(c.categoryId)).reduce((s, c) => s + c.total, 0);

  // Sankey: income flows to spending by category group, plus whatever is saved.
  const groupOf = new Map(categories.map((c) => [c.id, c.group]));
  const groups = new Map<string, number>();
  for (const c of byCategory) groups.set(groupOf.get(c.categoryId) ?? "Other", (groups.get(groupOf.get(c.categoryId) ?? "Other") ?? 0) + c.total);
  const right = [...groups.entries()].sort((a, b) => b[1] - a[1]).map(([name, value], i) => ({ name, value, color: GROUP_COLORS[i % GROUP_COLORS.length] }));
  if (totals.income > spent) right.push({ name: "Savings", value: totals.income - spent, color: "#10906a" });
  const left = [{ name: "Income", value: totals.income, color: "#10906a" }];
  if (spent > totals.income) left.push({ name: "Beyond income", value: spent - totals.income, color: "#d3403a" });

  return {
    currency,
    slices: byCategory.map((c) => ({ name: c.name, value: c.total, color: c.color })),
    centerLabel: "spent this month",
    trend: {
      labels: trend.map((t) => monthLabel(t.month)),
      series: [
        { name: "Spending", color: "var(--accent)", values: trend.map((t) => t.expense), fill: true },
        { name: "Income", color: "#10906a", values: trend.map((t) => t.income), dashed: true },
      ],
      note: `The six months to ${monthLabel(month)} ${month.slice(0, 4)}, from transaction dates.`,
    },
    gauges: [
      { label: "Budget used", pct: budgetUsed, value: budgetLimit ? pctText(budgetUsed) : "No budgets", color: budgetUsed > 1 ? "#d3403a" : budgetUsed > 0.85 ? "#b87709" : "var(--accent)" },
      { label: "vs 6-mo average", pct: Math.min(1, vsAverage / 2), value: average.average ? `${average.variancePct >= 0 ? "+" : ""}${Math.round(average.variancePct)}%` : "—", color: vsAverage > 1 ? "#d3403a" : "#00b37e" },
      { label: "Savings rate", pct: savingsRate, value: totals.income > 0 ? pctText(savingsRate) : "No income", color: "#10906a" },
      { label: "Recurring share", pct: spent ? recurringSpend / spent : 0, value: spent ? pctText(recurringSpend / spent) : "—", color: "#2b8fff" },
      { label: "Largest category", pct: spent ? largest / spent : 0, value: spent ? `${pctText(largest / spent)}` : "—", color: "#ff6b2c" },
      { label: "Budgeted share", pct: spent ? budgetedSpend / spent : 0, value: spent ? pctText(budgetedSpend / spent) : "—", color: "var(--accent-2)" },
    ],
    sankey: { left, right, note: "Income on the left, flowing to what it was spent on and what was saved." },
  };
}

export function ExpensesChartCard({ currencies, summaries, categories, transactions, month }: { currencies: Currency[]; summaries: Record<string, CurrencySummary>; categories: CategoryDto[]; transactions: TransactionDto[]; month: string }) {
  const [style, setStyle] = useChartStyle("expenses");
  const cells = currencies.filter((c) => summaries[c]).map((c) => cellFor(c, summaries[c], categories, transactions, month));
  return <StyleChartCard title="Spending breakdown" cells={cells} style={style} onStyleChange={setStyle} />;
}

