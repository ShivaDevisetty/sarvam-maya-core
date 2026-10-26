"use client";

import { useMemo, useState } from "react";
import { AppIcon } from "@/components/icons/AppIcon";
import { formatMoney } from "@/lib/bankingSections";

type BudgetItem = {
  id: string;
  name: string;
  amount: number;
  currency: string;
  period: string;
  categoryIds: string[];
  colour?: string | null;
  pinned: boolean;
  isIncome: boolean;
};

type Props = {
  budgets: BudgetItem[];
  transactions: any[];
  categories: any[];
  currency: string;
  onRefresh: () => void;
  onOpenAdd: () => void;
};

export function BudgetsTab({
  budgets,
  transactions,
  categories,
  currency,
  onRefresh,
  onOpenAdd,
}: Props) {
  const [filterPeriod, setFilterPeriod] = useState<string>("all");
  const activeCurrency = currency === "ALL" ? "USD" : currency;

  const now = new Date();
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const daysRemaining = Math.max(1, daysInMonth - now.getDate());

  // Category lookup
  const categoryMap = useMemo(() => {
    return new Map(categories.map((c) => [c.id, c]));
  }, [categories]);

  // Calculate spent per budget
  const budgetStats = useMemo(() => {
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    return budgets.map((b) => {
      const catSet = new Set(b.categoryIds);
      const spent = transactions
        .filter((t) => {
          if (t.type !== (b.isIncome ? "INCOME" : "EXPENSE")) return false;
          if (new Date(t.date) < monthStart) return false;
          if (catSet.size > 0 && !catSet.has(t.categoryId)) return false;
          return true;
        })
        .reduce((sum, t) => sum + (Number(t.amount) || 0), 0);

      const limit = Number(b.amount) || 1;
      const left = Math.max(0, limit - spent);
      const pct = Math.min(100, Math.round((spent / limit) * 100));
      const daily = (left / daysRemaining).toFixed(2);

      return {
        ...b,
        spent,
        left,
        pct,
        daily,
      };
    });
  }, [budgets, transactions, now, daysRemaining]);

  const filtered = useMemo(() => {
    if (filterPeriod === "all") return budgetStats;
    return budgetStats.filter((b) => b.period === filterPeriod);
  }, [budgetStats, filterPeriod]);

  async function handleTogglePin(budget: BudgetItem) {
    const res = await fetch("/api/budget/budgets", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: budget.id,
        pinned: !budget.pinned,
      }),
    });
    if (res.ok) onRefresh();
  }

  async function handleDelete(id: string) {
    if (!window.confirm("Delete this budget?")) return;
    const res = await fetch(`/api/budget/budgets?id=${id}`, { method: "DELETE" });
    if (res.ok) onRefresh();
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <div className="flex items-center rounded-full bg-surface-muted p-1 text-xs font-semibold">
            {["all", "monthly", "weekly", "yearly"].map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setFilterPeriod(p)}
                className={`rounded-full px-4 py-1.5 transition ${
                  filterPeriod === p
                    ? "bg-container text-on-container shadow-sm"
                    : "text-muted hover:text-fg"
                }`}
              >
                {p[0].toUpperCase() + p.slice(1)}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenAdd}
          className="flex items-center gap-1.5 rounded-full bg-accent px-5 py-2 text-xs font-semibold text-on-accent transition hover:opacity-95 self-end sm:self-auto"
        >
          <AppIcon name="add" size={14} />
          <span>Add Budget</span>
        </button>
      </div>

      {/* Budgets Grid extending to corners */}
      {filtered.length === 0 ? (
        <div className="rounded-card bg-surface p-12 text-center text-sm text-muted shadow-[var(--shadow)]">
          No budgets found. Create one to track spending limits.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((b) => (
            <div
              key={b.id}
              className="flex flex-col justify-between rounded-card bg-surface p-6 shadow-[var(--shadow)] transition hover:shadow-md"
            >
              <div>
                <div className="flex items-start justify-between">
                  <div>
                    <div className="flex items-center gap-2">
                      <h4 className="font-bold text-base text-fg">{b.name}</h4>
                      {b.pinned && (
                        <span className="rounded-full bg-container px-2 py-0.5 text-[9px] font-bold text-on-container">
                          PINNED
                        </span>
                      )}
                    </div>
                    <span className="inline-block mt-0.5 text-xs text-muted font-medium">
                      {b.period[0].toUpperCase() + b.period.slice(1)} budget
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleTogglePin(b)}
                    className={`rounded-full p-1.5 text-muted hover:text-fg transition ${
                      b.pinned ? "text-accent" : ""
                    }`}
                    title={b.pinned ? "Unpin" : "Pin to top"}
                  >
                    <AppIcon name="star" size={16} />
                  </button>
                </div>

                {/* Amounts display */}
                <div className="mt-4 flex items-baseline justify-between">
                  <div>
                    <span className="text-2xl font-extrabold text-fg">
                      {formatMoney(b.left, b.currency || activeCurrency)}
                    </span>
                    <span className="text-xs text-muted ml-1.5 font-medium">remaining</span>
                  </div>
                  <div className="text-xs text-muted">
                    Limit: {formatMoney(Number(b.amount), b.currency || activeCurrency)}
                  </div>
                </div>

                {/* Progress bar */}
                <div className="mt-3">
                  <div className="h-2.5 w-full rounded-full bg-surface-muted overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        b.pct > 100 ? "bg-danger" : b.pct > 85 ? "bg-warning" : "bg-accent"
                      }`}
                      style={{ width: `${b.pct}%` }}
                    />
                  </div>
                  <div className="mt-2 flex justify-between text-xs text-muted">
                    <span>{b.pct}% spent</span>
                    <span>{formatMoney(b.spent, b.currency || activeCurrency)}</span>
                  </div>
                </div>

                {/* Categories badges */}
                {b.categoryIds.length > 0 && (
                  <div className="mt-4 flex flex-wrap gap-1.5">
                    {b.categoryIds.map((cid) => {
                      const cat = categoryMap.get(cid);
                      if (!cat) return null;
                      return (
                        <span
                          key={cid}
                          className="rounded-full bg-surface-muted px-2.5 py-0.5 text-[10px] font-semibold text-muted"
                        >
                          {cat.name}
                        </span>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="mt-5 pt-3 border-t border-surface-muted flex items-center justify-between text-xs text-muted">
                <span>Daily allowance: <strong className="text-fg">{formatMoney(Number(b.daily), b.currency || activeCurrency)}/d</strong></span>
                <button
                  type="button"
                  onClick={() => handleDelete(b.id)}
                  className="hover:text-danger"
                  title="Delete"
                >
                  <AppIcon name="delete" size={14} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
