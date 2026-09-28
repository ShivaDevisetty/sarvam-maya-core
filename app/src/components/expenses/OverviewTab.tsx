"use client";

import { motion } from "framer-motion";
import { ArrowRight, Landmark, Repeat, TrendingDown, TrendingUp } from "lucide-react";
import { cardHover, listContainer, listItem } from "@/lib/motion";
import { formatMoney, type Currency, type CurrencySummary } from "@/lib/expensesClient";
import { ACCOUNT_KIND_LABEL } from "@/lib/expensesTypes";
import { Chip } from "./Chip";
import { BudgetRing, CategoryDonut, GradientBar, TrendChart } from "./charts";
import { ExpenseIcon, gradientFor } from "@/lib/expenseIcons";

export function OverviewTab({ currency, summary, onGoto }: { currency: Currency; summary: CurrencySummary; onGoto: (tab: "add" | "budget" | "export") => void }) {
  const { totals, byCategory, accounts, budgets, average } = summary;
  const totalBudget = budgets.reduce((sum, b) => sum + b.limit, 0);
  const totalSpentOnBudgeted = budgets.reduce((sum, b) => sum + b.spent, 0);
  const catTotal = byCategory.reduce((sum, c) => sum + c.total, 0);

  return (
    <div className="flex flex-col gap-5">
      {/* Hero */}
      <div className="grid gap-5 rounded-card border border-surface-muted bg-surface p-5 shadow-[0_16px_40px_rgba(86,76,150,0.10)] sm:p-6 md:grid-cols-[180px_1fr] md:items-center">
        <div className="flex justify-center"><BudgetRing pct={totalBudget > 0 ? totalSpentOnBudgeted / totalBudget : 0} /></div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">Net this month</p>
          <p className={`mt-1 text-4xl font-bold tracking-tight ${totals.net < 0 ? "text-red-600" : ""}`}>{totals.net < 0 ? "-" : ""}{formatMoney(totals.net, currency)}</p>
          <div className="mt-4 flex flex-wrap gap-x-6 gap-y-3 text-sm">
            <Stat label="Income" value={formatMoney(totals.income, currency)} />
            <Stat label="Spent" value={formatMoney(totals.expense, currency)} />
            <Stat label="Avg/month" value={formatMoney(average.average, currency)} />
            <Stat label="vs average" value={`${average.variancePct >= 0 ? "+" : ""}${Math.round(average.variancePct)}%`} tone={average.variancePct > 0 ? "text-red-600" : "text-emerald-600"} />
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <button onClick={() => onGoto("add")} className="flex items-center gap-1 rounded-card bg-accent px-3 py-2 text-xs font-medium text-white hover:opacity-90">Add expense <ArrowRight size={13} /></button>
            <button onClick={() => onGoto("budget")} className="rounded-card border border-surface-muted px-3 py-2 text-xs font-medium hover:bg-surface-muted">Budget</button>
            <button onClick={() => onGoto("export")} className="rounded-card border border-surface-muted px-3 py-2 text-xs font-medium hover:bg-surface-muted">Export</button>
          </div>
        </div>
      </div>

      {/* Account cards */}
      {accounts.length > 0 && (
        <motion.div variants={listContainer} initial="initial" animate="animate" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {accounts.map((account) => (
            <motion.div key={account.id} variants={listItem} {...cardHover}>
              <div className="relative flex min-h-[132px] flex-col justify-between overflow-hidden rounded-2xl p-4 text-white shadow-[0_18px_40px_rgba(23,20,46,0.18)]" style={{ background: gradientFor(account.color) }}>
                <span className="pointer-events-none absolute -right-6 -top-10 h-40 w-40 rounded-full bg-white/15 blur-2xl" />
                <div className="relative flex items-start justify-between">
                  <div><p className="text-sm font-semibold">{account.name}</p><p className="text-[10px] font-semibold uppercase tracking-wide opacity-75">{ACCOUNT_KIND_LABEL[account.kind as keyof typeof ACCOUNT_KIND_LABEL]}</p></div>
                  <Chip icon={account.icon} color={account.color} logoUrl={account.logoUrl} size={32} />
                </div>
                <div className="relative">
                  <p className="text-[10px] font-semibold uppercase tracking-wide opacity-70">Balance</p>
                  <p className="text-xl font-bold tracking-tight">{formatMoney(account.balance, currency)}</p>
                  <div className="mt-2 flex gap-4">
                    <MiniBar label="In" value={account.inThisMonth} max={Math.max(account.inThisMonth, account.outThisMonth, 1)} />
                    <MiniBar label="Out" value={account.outThisMonth} max={Math.max(account.inThisMonth, account.outThisMonth, 1)} />
                  </div>
                </div>
              </div>
            </motion.div>
          ))}
        </motion.div>
      )}

      <div className="grid gap-5 xl:grid-cols-2">
        {/* Category donut */}
        <div className="rounded-card border border-surface-muted bg-surface p-5 shadow-[0_16px_40px_rgba(86,76,150,0.10)]">
          <h2 className="mb-3 text-sm font-semibold">Spending by category</h2>
          <div className="flex flex-wrap items-center gap-5">
            <CategoryDonut rows={byCategory} total={catTotal} currency={currency} />
            <div className="flex flex-1 flex-col gap-2 text-xs">
              {byCategory.slice(0, 6).map((row) => (
                <div key={row.categoryId} className="flex items-center gap-2"><span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: row.color }} /><span className="min-w-0 flex-1 truncate text-gray-500">{row.name}</span><span className="font-medium">{formatMoney(row.total, currency)}</span></div>
              ))}
              {byCategory.length === 0 && <p className="text-gray-500">Nothing spent yet.</p>}
            </div>
          </div>
        </div>

        {/* Category ranking */}
        <div className="rounded-card border border-surface-muted bg-surface p-5 shadow-[0_16px_40px_rgba(86,76,150,0.10)]">
          <h2 className="mb-1 text-sm font-semibold">Category ranking</h2>
          {byCategory.length === 0 ? <p className="text-sm text-gray-500">No spending yet.</p> : byCategory.slice(0, 8).map((row) => (
            <GradientBar key={row.categoryId} icon={<ExpenseIcon name={row.icon} size={14} />} color={row.color} label={row.name} value={row.total} pct={catTotal ? (row.total / catTotal) * 100 : 0} currency={currency} />
          ))}
        </div>
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        {/* Budget tiles */}
        <div className="rounded-card border border-surface-muted bg-surface p-5 shadow-[0_16px_40px_rgba(86,76,150,0.10)]">
          <h2 className="mb-3 text-sm font-semibold">Budgets</h2>
          {budgets.length === 0 ? <p className="text-sm text-gray-500">No budgets set. Add one from the Budget tab.</p> : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {budgets.map((b) => {
                const pct = b.limit > 0 ? (b.spent / b.limit) * 100 : 0;
                const tone = b.status === "over" ? "bg-red-50 text-red-800" : b.status === "close" ? "bg-amber-50 text-amber-800" : "bg-surface-muted";
                return (
                  <div key={b.categoryId} className={`rounded-2xl p-3 ${tone} ${b.status === "over" ? "animate-pulse" : ""}`}>
                    <div className="mb-2 flex h-8 w-8 items-center justify-center rounded-xl text-white" style={{ background: gradientFor(b.color) }}><ExpenseIcon name={b.icon} size={16} /></div>
                    <p className="truncate text-xs font-semibold">{b.name}</p>
                    <p className="text-base font-bold">{formatMoney(b.spent, currency)}</p>
                    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-black/10"><div className="h-1.5 rounded-full" style={{ width: `${Math.min(100, pct)}%`, background: b.status === "over" ? "#d3403a" : b.status === "close" ? "#b87709" : "#6650e8" }} /></div>
                    <p className="mt-1 text-[11px] opacity-75">{Math.round(pct)}% of {formatMoney(b.limit, currency)}</p>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Recurring + trend */}
        <div className="flex flex-col gap-5">
          <div className="rounded-card border border-surface-muted bg-surface p-5 shadow-[0_16px_40px_rgba(86,76,150,0.10)]">
            <h2 className="mb-2 flex items-center gap-2 text-sm font-semibold"><Repeat size={14} /> Recurring this month</h2>
            <p className="text-sm text-gray-500">{totals.recurringCount} recurring transaction{totals.recurringCount === 1 ? "" : "s"} logged.</p>
          </div>
          <div className="rounded-card border border-surface-muted bg-surface p-5 shadow-[0_16px_40px_rgba(86,76,150,0.10)]">
            <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold">{totals.net >= 0 ? <TrendingUp size={14} /> : <TrendingDown size={14} />} 6-month trend</h2>
            <TrendChart rows={summary.trend} currency={currency} />
            <p className="mt-1 text-[11px] text-gray-500">Solid = spending, dashed = income</p>
          </div>
        </div>
      </div>

      {accounts.length === 0 && (
        <div className="rounded-card border border-dashed border-surface-muted bg-surface p-10 text-center">
          <Landmark className="mx-auto mb-3 text-accent" size={26} />
          <p className="text-sm font-medium">No accounts yet</p>
          <p className="mt-1 text-xs text-gray-500">Add one from the Accounts tab before logging transactions.</p>
        </div>
      )}
    </div>
  );
}

function Stat({ label, value, tone }: { label: string; value: string; tone?: string }) {
  return <div><p className="text-[11px] text-gray-500">{label}</p><p className={`text-base font-semibold ${tone ?? ""}`}>{value}</p></div>;
}
function MiniBar({ label, value, max }: { label: string; value: number; max: number }) {
  return <div className="flex-1"><p className="text-[10px] font-semibold opacity-80">{label} {value.toFixed(0)}</p><div className="mt-1 h-1 overflow-hidden rounded-full bg-white/25"><div className="h-1 rounded-full bg-white" style={{ width: `${(value / max) * 100}%` }} /></div></div>;
}
