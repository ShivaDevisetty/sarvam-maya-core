"use client";

import { useState } from "react";
import { Plus, Trash2 } from "@/components/icons/lucide";
import { expensesApi, formatMoney, type Currency, type CurrencySummary } from "@/lib/expensesClient";
import type { CategoryDto } from "@/lib/expensesTypes";
import { Chip } from "./Chip";
import { BudgetRing } from "./charts";
import { BudgetCard } from "./BudgetCard";

export function BudgetTab({ currency, summary, categories, onChanged }: { currency: Currency; summary: CurrencySummary; categories: CategoryDto[]; onChanged: () => void }) {
  const { budgets, totals, average } = summary;
  const totalLimit = budgets.reduce((sum, b) => sum + b.limit, 0);
  const totalSpent = budgets.reduce((sum, b) => sum + b.spent, 0);
  const unbudgeted = summary.byCategory.filter((c) => !budgets.some((b) => b.categoryId === c.categoryId));
  const budgetedIds = new Set(budgets.map((b) => b.categoryId));
  const [newCategoryId, setNewCategoryId] = useState("");
  const [newAmount, setNewAmount] = useState("");
  const [error, setError] = useState("");
  const [editing, setEditing] = useState<Record<string, string>>({});

  const spendableCategories = categories.filter((c) => !c.isIncome && !budgetedIds.has(c.id));

  async function addBudget(e: React.FormEvent) {
    e.preventDefault(); setError("");
    if (!newCategoryId || !newAmount) return;
    const { error: err } = await expensesApi.setBudget({ categoryId: newCategoryId, currency, amount: Number(newAmount) });
    if (err) { setError(err); return; }
    setNewCategoryId(""); setNewAmount(""); onChanged();
  }

  async function saveLimit(categoryId: string) {
    const amount = Number(editing[categoryId]);
    if (!Number.isFinite(amount) || amount <= 0) return;
    await expensesApi.setBudget({ categoryId, currency, amount });
    setEditing((cur) => { const next = { ...cur }; delete next[categoryId]; return next; });
    onChanged();
  }

  async function remove(categoryId: string) {
    const budget = budgets.find((b) => b.categoryId === categoryId);
    if (!budget) return;
    // budgets carry their own id server-side via the categoryId+currency pair; fetch once for the id.
    const list = await expensesApi.budgets();
    const row = list.data?.find((b) => b.categoryId === categoryId && b.currency === currency);
    if (row) await expensesApi.deleteBudget(row.id);
    onChanged();
  }

  return (
    <div className="grid gap-5 xl:grid-cols-[1.1fr_0.9fr]">
      <div className="flex flex-col gap-5">
        <div className="flex items-center gap-5 rounded-card border border-surface-muted bg-surface p-5 shadow-[var(--shadow)]">
          <BudgetRing pct={totalLimit > 0 ? totalSpent / totalLimit : 0} size={110} />
          <div>
            <p className="text-sm font-semibold">{formatMoney(totalSpent, currency)} of {formatMoney(totalLimit, currency)} spent</p>
            <p className="mt-1 text-xs text-gray-500">{average.average > 0 ? `${average.variancePct >= 0 ? "up" : "down"} ${Math.abs(Math.round(average.variancePct))}% vs your 6-month average of ${formatMoney(average.average, currency)}` : "No spending history yet to compare against."}</p>
            <p className="mt-1 text-xs text-gray-500">Total spent this month: {formatMoney(totals.expense, currency)}</p>
          </div>
        </div>

        {budgets.length > 0 && (
          <div className="grid gap-3 sm:grid-cols-2">
            {budgets.map((b) => (
              <BudgetCard
                key={b.categoryId}
                category={b.name}
                iconName={b.icon}
                spent={b.spent}
                limit={b.limit}
                currency={currency}
                color={b.color}
              />
            ))}
          </div>
        )}

        <div className="rounded-card border border-surface-muted bg-surface p-5 shadow-[var(--shadow)]">
          <h2 className="mb-3 text-sm font-semibold">Budget Details &amp; Limits</h2>
          {budgets.length === 0 && <p className="mb-3 text-sm text-gray-500">No budgets yet.</p>}
          {budgets.map((b) => {
            const pct = b.limit > 0 ? (b.spent / b.limit) * 100 : 0;
            const left = b.limit - b.spent;
            const pill = b.status === "over" ? "bg-red-100 text-red-700" : b.status === "close" ? "bg-amber-100 text-amber-700" : "bg-emerald-100 text-emerald-700";
            return (
              <div key={b.categoryId} className={`flex items-center gap-3 border-t border-surface-muted py-2.5 first:border-t-0 ${b.status === "over" ? "rounded-xl bg-red-50 px-2" : ""}`}>
                <Chip icon={b.icon} color={b.color} size={32} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{b.name}</p>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-surface-muted"><div className="h-1.5 rounded-full" style={{ width: `${Math.min(100, pct)}%`, background: b.status === "over" ? "#d3403a" : b.status === "close" ? "#b87709" : "var(--accent)" }} /></div>
                </div>
                <input
                  value={editing[b.categoryId] ?? String(b.limit)}
                  onChange={(e) => setEditing((cur) => ({ ...cur, [b.categoryId]: e.target.value }))}
                  onBlur={() => editing[b.categoryId] !== undefined && saveLimit(b.categoryId)}
                  className="w-20 rounded-lg border border-surface-muted bg-transparent px-2 py-1 text-right text-sm outline-none focus:border-accent"
                />
                <span className={`w-24 shrink-0 text-right text-xs ${left < 0 ? "text-red-600" : "text-gray-500"}`}>{left < 0 ? "over by " : "left "}{formatMoney(Math.abs(left), currency)}</span>
                <span className={`shrink-0 rounded-full px-2 py-1 text-[10px] font-semibold ${pill}`}>{b.status}</span>
                <button onClick={() => remove(b.categoryId)} aria-label={`Remove budget for ${b.name}`} className="rounded-lg p-1.5 text-gray-500 hover:bg-surface-muted hover:text-red-600"><Trash2 size={14} /></button>
              </div>
            );
          })}
          <form onSubmit={addBudget} className="mt-3 flex flex-wrap items-center gap-2 border-t border-surface-muted pt-3">
            <select value={newCategoryId} onChange={(e) => setNewCategoryId(e.target.value)} className="min-w-0 flex-1 rounded-lg border border-surface-muted bg-transparent px-2 py-1.5 text-sm"><option value="">Choose a category</option>{spendableCategories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
            <input value={newAmount} onChange={(e) => setNewAmount(e.target.value)} type="number" step="0.01" placeholder="Limit" className="w-24 rounded-lg border border-surface-muted bg-transparent px-2 py-1.5 text-sm" />
            <button type="submit" className="flex items-center gap-1 rounded-lg bg-accent px-3 py-1.5 text-xs font-medium text-on-accent hover:opacity-90"><Plus size={13} /> Add budget</button>
          </form>
          {error && <p className="mt-2 text-xs text-red-600">{error}</p>}
        </div>
      </div>

      <div className="rounded-card border border-surface-muted bg-surface p-5 shadow-[var(--shadow)]">
        <h2 className="mb-3 text-sm font-semibold">Unbudgeted categories</h2>
        <p className="mb-3 text-xs text-gray-500">Spending happened here this month, but there's no limit set.</p>
        {unbudgeted.length === 0 ? <p className="text-sm text-gray-500">Everything you spent on this month has a budget.</p> : unbudgeted.map((c) => (
          <div key={c.categoryId} className="flex items-center gap-3 border-t border-surface-muted py-2.5 first:border-t-0">
            <Chip icon={c.icon} color={c.color} size={30} />
            <span className="flex-1 truncate text-sm">{c.name}</span>
            <span className="text-sm font-medium">{formatMoney(c.total, currency)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
