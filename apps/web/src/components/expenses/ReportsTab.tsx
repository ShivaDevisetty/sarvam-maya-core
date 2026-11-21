"use client";

import { useMemo, useState } from "react";
import { formatMoney, type Currency, type CurrencySummary } from "@/lib/expensesClient";
import type { TransactionDto } from "@/lib/expensesTypes";
import { PALETTE } from "@/lib/expenseIcons";
import { percent } from "@/lib/displayState";
import { MonthlyBars, TrendChart } from "./charts";
import { CategoryPieChart, type CategorySlice } from "@/components/ui/charts";
import { CashFlowForecastCard } from "./CashFlowForecastCard";
import { Chip } from "./Chip";
import { ActivityFeed } from "@/components/budget/ActivityFeed";

// Budget › All Spending, Sarvix's way (ADR 0019): the month's categories as a donut beside their ranked list; pick
// one to see its transactions below. The trend, forecast and merchants follow.
export function ReportsTab({ currency, summary, transactions }: { currency: Currency; summary: CurrencySummary; transactions: TransactionDto[] }) {
  const [picked, setPicked] = useState<string | null>(null);
  const catTotal = summary.byCategory.reduce((sum, c) => sum + c.total, 0);

  const pieSlices: CategorySlice[] = useMemo(() => {
    const top = summary.byCategory.slice(0, 8);
    const rest = summary.byCategory.slice(8).reduce((t, c) => t + c.total, 0);
    return [
      ...top.map((c, i) => ({ id: c.categoryId, name: c.name, amount: c.total, color: c.color || PALETTE[i % PALETTE.length], icon: c.icon })),
      ...(rest > 0 ? [{ id: "other", name: "Other", amount: rest, color: "#94A3B8", icon: "more-horizontal" }] : []),
    ];
  }, [summary.byCategory]);
  const pickedRow = summary.byCategory.find((c) => c.categoryId === picked);
  const pickedTx = useMemo(() => transactions.filter((t) => t.categoryId === picked && t.currency === currency), [transactions, picked, currency]);

  return (
    <div className="flex flex-col gap-5">
      <section aria-label="Spending by category" className="rounded-card bg-surface p-5 shadow-card">
        {summary.byCategory.length === 0 ? (
          <p className="p-6 text-center text-sm text-muted">No spending this month yet.</p>
        ) : (
          <div className="grid items-center gap-6 lg:grid-cols-[auto_minmax(0,1fr)]">
            <div className="flex flex-col items-center gap-1">
              <CategoryPieChart slices={pieSlices} currencyCode={currency} size={260} showLegend={false} />
              <p className="text-sm text-muted">Spent this month: <strong className="text-fg tabular-nums">{formatMoney(catTotal, currency)}</strong></p>
            </div>
            <ul className="flex flex-col gap-1">
              {summary.byCategory.map((row) => {
                const share = catTotal ? row.total / catTotal : 0;
                const on = picked === row.categoryId;
                return (
                  <li key={row.categoryId}>
                    <button type="button" aria-pressed={on} onClick={() => setPicked(on ? null : row.categoryId)}
                      className={`flex w-full items-center gap-3 rounded-2xl px-2 py-2 text-left ${on ? "bg-container text-on-container" : "hover:bg-surface-muted"}`}
                      style={{ "--cat": row.color } as React.CSSProperties}>
                      <Chip icon={row.icon} color={row.color} size={40} round />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-baseline justify-between gap-2">
                          <span className="truncate text-sm font-semibold" title={row.name}>{row.name}</span>
                          <span className="shrink-0 text-sm font-bold tabular-nums">{formatMoney(row.total, currency)}</span>
                        </span>
                        <span className="mt-1 flex items-center gap-2">
                          <span className="relative h-2 flex-1 overflow-hidden rounded-full bg-surface-strong"><span className="cat-fill absolute inset-y-0 left-0 rounded-full" style={{ width: `${share * 100}%` }} /></span>
                          <span className="w-10 shrink-0 text-right text-xs tabular-nums">{percent(share)}</span>
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </section>

      {pickedRow && (
        <section aria-label={`${pickedRow.name} this month`} className="flex flex-col gap-2">
          <h2 className="px-1 text-base font-bold">{pickedRow.name} this month</h2>
          <ActivityFeed transactions={pickedTx} today={new Date().toLocaleDateString("en-CA")} />
        </section>
      )}

      <CashFlowForecastCard currency={currency} summary={summary} />

      <div className="grid gap-5 xl:grid-cols-2">
        <div className="rounded-card bg-surface p-5 shadow-card">
          <h2 className="mb-1 text-sm font-semibold">Income vs spending, last 6 months</h2>
          <p className="mb-3 text-xs text-muted">Average monthly spend: {formatMoney(summary.average.average, currency)}. Months above average are red.</p>
          <MonthlyBars rows={summary.trend} average={summary.average.average} currency={currency} />
        </div>
        <div className="rounded-card bg-surface p-5 shadow-card">
          <h2 className="mb-3 text-sm font-semibold">Spending trend</h2>
          <TrendChart rows={summary.trend} currency={currency} />
        </div>
      </div>

      <div className="rounded-card bg-surface p-5 shadow-card">
        <h2 className="mb-3 text-sm font-semibold">Top merchants</h2>
        {summary.byMerchant.length === 0 ? <p className="text-sm text-muted">No merchants recorded yet.</p> : (
          <ol className="flex flex-col gap-2.5 text-sm">
            {summary.byMerchant.map((row, i) => (
              <li key={row.merchant} className="flex items-center gap-3"><span className="w-5 shrink-0 text-xs text-muted">{i + 1}</span><span className="min-w-0 flex-1 truncate" title={row.merchant}>{row.merchant}</span><span className="font-medium tabular-nums">{formatMoney(row.total, currency)}</span></li>
            ))}
          </ol>
        )}
      </div>
    </div>
  );
}
