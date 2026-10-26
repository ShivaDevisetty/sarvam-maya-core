"use client";

import { useMemo } from "react";
import { formatMoney, monthLabel, type Currency, type CurrencySummary } from "@/lib/expensesClient";
import { CURRENCY_SYMBOL } from "@/lib/expensesTypes";
import { percent } from "@/lib/displayState";
import { dateLocale } from "@/lib/displayState";
import { CategoryPieChart, SpendingLineChart, type CategorySlice, type SpendingLinePoint } from "@/components/ui/charts";
import { Amount } from "@/components/ui/Amount";
import { ChevronRight, CreditCard, PiggyBank, TrendingUp, Wallet } from "@/components/icons/lucide";

const PALETTE = ["#22c55e", "#3b82f6", "#eab308", "#f97316", "#ec4899", "#14b8a6", "#ef4444", "#06b6d4"];
const short = (month: string) => new Date(`${month}-01T00:00:00Z`).toLocaleDateString(dateLocale(), { month: "short", timeZone: "UTC" });

export function ExpensesCashewOverview({
  currencies,
  summaries,
  month,
  onGoto,
}: {
  currencies: Currency[];
  summaries: Record<string, CurrencySummary>;
  month: string;
  onGoto: (tab: "budget" | "transactions" | "categories") => void;
}) {
  return (
    <div className="flex w-full flex-col gap-8">
      {currencies.length === 0 && (
        <div className="rounded-card border border-surface-muted bg-surface p-12 text-center text-sm text-muted">
          No transactions recorded yet for {monthLabel(month)}.
        </div>
      )}

      {currencies.map((cu) => {
        const sm = summaries[cu];
        if (!sm) return null;
        return <CurrencyOverviewBlock key={cu} cu={cu} sm={sm} month={month} currenciesCount={currencies.length} onGoto={onGoto} />;
      })}
    </div>
  );
}

function CurrencyOverviewBlock({
  cu,
  sm,
  month: _month,
  currenciesCount,
  onGoto,
}: {
  cu: Currency;
  sm: CurrencySummary;
  month: string;
  currenciesCount: number;
  onGoto: (tab: "budget" | "transactions" | "categories") => void;
}) {
  const m = (v: number) => formatMoney(v, cu);
  const ms = (v: number) => formatMoney(v, cu, { short: true });
  const { totals, average, byCategory, byMerchant, budgets, trend } = sm;

  const rate = totals.income > 0 ? totals.net / totals.income : null;
  const vsAvg = average.average > 0 ? totals.expense / average.average - 1 : null;
  const catTotal = byCategory.reduce((t, c) => t + c.total, 0);

  // Pie slices for Spending by Category
  const pieSlices: CategorySlice[] = useMemo(() => {
    const top = byCategory.slice(0, 8);
    const rest = byCategory.slice(8).reduce((t, c) => t + c.total, 0);
    return [
      ...top.map((c, i) => ({
        id: c.categoryId,
        name: c.name,
        amount: c.total,
        color: c.color || PALETTE[i % PALETTE.length],
        icon: c.icon,
      })),
      ...(rest > 0 ? [{ id: "other", name: "Other", amount: rest, color: "#94A3B8", icon: "more-horizontal" }] : []),
    ];
  }, [byCategory]);

  // Line chart points for 6-Month Spending Trend
  const trendPoints: SpendingLinePoint[] = useMemo(() => {
    return trend.map((t) => ({
      label: short(t.month),
      date: t.month,
      amount: t.expense,
    }));
  }, [trend]);

  return (
    <div className="flex w-full flex-col gap-6">
      {currenciesCount > 1 && (
        <div className="flex items-center gap-2 border-b border-surface-muted pb-2 text-base font-bold text-fg">
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-container text-xs font-bold text-on-container">
            {CURRENCY_SYMBOL[cu]}
          </span>
          <span>{cu} Breakdown</span>
        </div>
      )}

      {/* Hero Stats in Cashew Material 3 Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {/* Spent */}
        <div className="flex flex-col justify-between rounded-card border border-surface-muted/40 bg-surface p-5 shadow-[var(--shadow)] transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted">Total Spent</span>
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-rose-500/10 text-rose-600 dark:text-rose-400">
              <CreditCard size={16} />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-bold tracking-tight text-fg">{ms(totals.expense)}</div>
            <div className="mt-1 flex items-center gap-1.5 text-xs text-muted">
              {vsAvg === null ? (
                "No average baseline yet"
              ) : (
                <>
                  <span className={`inline-flex items-center font-semibold ${vsAvg > 0 ? "text-rose-600 dark:text-rose-400" : "text-emerald-600 dark:text-emerald-400"}`}>
                    {vsAvg > 0 ? "▲" : "▼"} {percent(Math.abs(vsAvg))}
                  </span>
                  <span>vs avg ({m(average.average)})</span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Income */}
        <div className="flex flex-col justify-between rounded-card border border-surface-muted/40 bg-surface p-5 shadow-[var(--shadow)] transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted">Total Income</span>
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
              <TrendingUp size={16} />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-bold tracking-tight text-fg">{ms(totals.income)}</div>
            <div className="mt-1 text-xs text-muted">
              {totals.transactionCount} transactions · {totals.recurringCount} recurring
            </div>
          </div>
        </div>

        {/* Net Saved */}
        <div className="flex flex-col justify-between rounded-card border border-surface-muted/40 bg-surface p-5 shadow-[var(--shadow)] transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted">Net Cashflow</span>
            <div className={`flex h-8 w-8 items-center justify-center rounded-full ${totals.net >= 0 ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400" : "bg-rose-500/10 text-rose-600 dark:text-rose-400"}`}>
              {totals.net >= 0 ? <PiggyBank size={16} /> : <Wallet size={16} />}
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-bold tracking-tight text-fg">
              <Amount direction={totals.net >= 0 ? "in" : "out"}>
                {ms(Math.abs(totals.net))}
              </Amount>
            </div>
            <div className="mt-1 text-xs text-muted">
              {totals.net >= 0 ? "Income exceeds expenses" : "Spent more than came in"}
            </div>
          </div>
        </div>

        {/* Savings Rate */}
        <div className="flex flex-col justify-between rounded-card border border-surface-muted/40 bg-surface p-5 shadow-[var(--shadow)] transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted">Savings Rate</span>
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-container text-on-container">
              <PiggyBank size={16} />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-bold tracking-tight text-fg">
              {rate === null ? "—" : percent(rate)}
            </div>
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-surface-muted">
              <div
                className="h-full rounded-full bg-accent transition-all duration-500"
                style={{ width: `${Math.min(100, Math.max(0, (rate ?? 0) * 100))}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Main Charts Row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* 6-Month Spending Line Chart (8 cols) */}
        <div className="flex flex-col rounded-card border border-surface-muted/40 bg-surface p-6 shadow-[var(--shadow)] lg:col-span-8">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-fg">Spending Trend</h3>
              <p className="text-xs text-muted">Monthly spend over the last 6 months</p>
            </div>
            <div className="flex items-center gap-1.5 text-xs font-medium">
              <span className="h-2.5 w-2.5 rounded-full bg-accent" />
              <span className="text-muted">Monthly Expense</span>
            </div>
          </div>
          <div className="h-64 w-full">
            <SpendingLineChart
              points={trendPoints}
              currencySymbol={CURRENCY_SYMBOL[cu]}
              height={240}
            />
          </div>
        </div>

        {/* Spending by Category Donut Chart (4 cols) */}
        <div className="flex flex-col rounded-card border border-surface-muted/40 bg-surface p-6 shadow-[var(--shadow)] lg:col-span-4">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-fg">By Category</h3>
              <p className="text-xs text-muted">{catTotal > 0 ? m(catTotal) : "No expenses"}</p>
            </div>
            <button
              type="button"
              onClick={() => onGoto("categories")}
              className="rounded-full px-2.5 py-1 text-xs font-semibold text-accent hover:bg-container/40"
            >
              View all
            </button>
          </div>
          <div className="flex flex-1 flex-col items-center justify-center">
            {pieSlices.length > 0 && catTotal > 0 ? (
              <CategoryPieChart
                slices={pieSlices}
                currencySymbol={CURRENCY_SYMBOL[cu]}
                currencyCode={cu}
                size={260}
              />
            ) : (
              <p className="py-12 text-center text-sm text-muted">No categorized expenses</p>
            )}
          </div>
        </div>
      </div>

      {/* Budgets & Top Merchants */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Budgets Progress (6 cols) */}
        <div className="flex flex-col rounded-card border border-surface-muted/40 bg-surface p-6 shadow-[var(--shadow)] lg:col-span-6">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-fg">Active Budgets</h3>
              <p className="text-xs text-muted">
                {budgets.length > 0 ? `${budgets.filter((b) => b.status === "over").length} over limit` : "No budgets set"}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onGoto("budget")}
              className="flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold text-accent hover:bg-container/40"
            >
              <span>Manage</span>
              <ChevronRight size={14} />
            </button>
          </div>

          <div className="flex flex-col gap-3">
            {budgets.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-surface-muted p-8 text-center">
                <p className="text-sm font-medium text-fg">No budgets for this month</p>
                <button
                  type="button"
                  onClick={() => onGoto("budget")}
                  className="mt-2 text-xs font-semibold text-accent hover:underline"
                >
                  Create a category budget
                </button>
              </div>
            ) : (
              budgets.map((b) => {
                const pct = b.limit > 0 ? Math.min(100, Math.round((b.spent / b.limit) * 100)) : 0;
                const isOver = b.status === "over";
                return (
                  <div key={b.categoryId} className="flex flex-col gap-1.5 rounded-2xl bg-surface-muted/40 p-3.5">
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-semibold text-fg">{b.name}</span>
                      <div className="flex items-center gap-1.5">
                        <span className="font-bold text-fg">{m(b.spent)}</span>
                        <span className="text-xs text-muted">/ {m(b.limit)}</span>
                        {isOver && (
                          <span className="rounded-full bg-rose-500/10 px-2 py-0.5 text-[10px] font-bold text-rose-600 dark:text-rose-400">
                            Over
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-surface-muted">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${isOver ? "bg-rose-500" : pct > 80 ? "bg-amber-500" : "bg-accent"}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Top Merchants (6 cols) */}
        <div className="flex flex-col rounded-card border border-surface-muted/40 bg-surface p-6 shadow-[var(--shadow)] lg:col-span-6">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-fg">Top Merchants</h3>
              <p className="text-xs text-muted">Where your money goes</p>
            </div>
            <button
              type="button"
              onClick={() => onGoto("transactions")}
              className="flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold text-accent hover:bg-container/40"
            >
              <span>Transactions</span>
              <ChevronRight size={14} />
            </button>
          </div>

          <div className="flex flex-col gap-2">
            {byMerchant.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted">No merchant records logged yet</p>
            ) : (
              byMerchant.slice(0, 5).map((r, i) => (
                <div
                  key={r.merchant}
                  className="flex items-center justify-between rounded-xl px-3 py-2.5 transition-colors hover:bg-surface-muted/50"
                >
                  <div className="flex items-center gap-3">
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-surface-muted text-xs font-bold text-muted">
                      {i + 1}
                    </span>
                    <span className="text-sm font-medium text-fg">{r.merchant}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-xs text-muted">
                      {percent(catTotal ? r.total / catTotal : 0)}
                    </span>
                    <span className="text-sm font-bold text-fg">{m(r.total)}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
