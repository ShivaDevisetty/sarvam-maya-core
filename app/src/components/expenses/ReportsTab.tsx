"use client";

import { formatMoney, type Currency, type CurrencySummary } from "@/lib/expensesClient";
import { ExpenseIcon } from "@/lib/expenseIcons";
import { GradientBar, MonthlyBars, TrendChart } from "./charts";

export function ReportsTab({ currency, summary }: { currency: Currency; summary: CurrencySummary }) {
  const catTotal = summary.byCategory.reduce((sum, c) => sum + c.total, 0);
  return (
    <div className="flex flex-col gap-5">
      <div className="rounded-card border border-surface-muted bg-surface p-5 shadow-[0_16px_40px_rgba(86,76,150,0.10)]">
        <h2 className="mb-1 text-sm font-semibold">Income vs spending, last 6 months</h2>
        <p className="mb-3 text-xs text-gray-500">Average monthly spend: {formatMoney(summary.average.average, currency)}. Months above average are red.</p>
        <MonthlyBars rows={summary.trend} average={summary.average.average} currency={currency} />
      </div>

      <div className="rounded-card border border-surface-muted bg-surface p-5 shadow-[0_16px_40px_rgba(86,76,150,0.10)]">
        <h2 className="mb-3 text-sm font-semibold">Spending trend</h2>
        <TrendChart rows={summary.trend} currency={currency} />
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        <div className="rounded-card border border-surface-muted bg-surface p-5 shadow-[0_16px_40px_rgba(86,76,150,0.10)]">
          <h2 className="mb-1 text-sm font-semibold">Category breakdown</h2>
          {summary.byCategory.length === 0 ? <p className="text-sm text-gray-500">No spending yet.</p> : summary.byCategory.map((row) => (
            <GradientBar key={row.categoryId} icon={<ExpenseIcon name={row.icon} size={14} />} color={row.color} label={row.name} value={row.total} pct={catTotal ? (row.total / catTotal) * 100 : 0} currency={currency} />
          ))}
        </div>
        <div className="rounded-card border border-surface-muted bg-surface p-5 shadow-[0_16px_40px_rgba(86,76,150,0.10)]">
          <h2 className="mb-3 text-sm font-semibold">Top merchants</h2>
          {summary.byMerchant.length === 0 ? <p className="text-sm text-gray-500">No merchants recorded yet.</p> : (
            <ol className="flex flex-col gap-2.5 text-sm">
              {summary.byMerchant.map((row, i) => (
                <li key={row.merchant} className="flex items-center gap-3"><span className="w-5 shrink-0 text-xs text-gray-400">{i + 1}</span><span className="min-w-0 flex-1 truncate">{row.merchant}</span><span className="font-medium">{formatMoney(row.total, currency)}</span></li>
              ))}
            </ol>
          )}
        </div>
      </div>
    </div>
  );
}
