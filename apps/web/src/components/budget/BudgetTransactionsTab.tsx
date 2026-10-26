"use client";

import { useMemo, useState } from "react";
import { AppIcon } from "@/components/icons/AppIcon";
import { formatMoney } from "@/lib/bankingSections";

type TransactionItem = {
  id: string;
  type: string;
  description: string;
  merchant?: string | null;
  categoryId?: string | null;
  currency: string;
  amount: number;
  date: string;
  accountId?: string | null;
  tags?: string[];
  notes?: string | null;
  category?: { id: string; name: string; icon: string; color: string } | null;
  account?: { id: string; name: string; icon: string; color: string } | null;
};

type Props = {
  transactions: TransactionItem[];
  categories: any[];
  accounts: any[];
  currency: string;
  onRefresh: () => void;
  onOpenAdd: () => void;
};

export function BudgetTransactionsTab({
  transactions,
  categories,
  accounts,
  currency,
  onRefresh,
  onOpenAdd,
}: Props) {
  const [typeFilter, setTypeFilter] = useState<string>("ALL");
  const [catFilter, setCatFilter] = useState<string>("ALL");
  const [accFilter, setAccFilter] = useState<string>("ALL");
  const [search, setSearch] = useState("");

  const activeCurrency = currency === "ALL" ? "USD" : currency;

  const filtered = useMemo(() => {
    return transactions.filter((t) => {
      if (typeFilter !== "ALL" && t.type !== typeFilter) return false;
      if (catFilter !== "ALL" && t.categoryId !== catFilter) return false;
      if (accFilter !== "ALL" && t.accountId !== accFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const desc = (t.description || "").toLowerCase();
        const merch = (t.merchant || "").toLowerCase();
        const notes = (t.notes || "").toLowerCase();
        return desc.includes(q) || merch.includes(q) || notes.includes(q);
      }
      return true;
    });
  }, [transactions, typeFilter, catFilter, accFilter, search]);

  async function handleDelete(id: string) {
    if (!window.confirm("Delete this transaction?")) return;
    const res = await fetch(`/api/expenses/transactions/${id}`, { method: "DELETE" });
    if (res.ok) onRefresh();
  }

  // Summary of filtered transactions
  const totals = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const t of filtered) {
      const amt = Number(t.amount) || 0;
      if (t.type === "INCOME") income += amt;
      else if (t.type === "EXPENSE") expense += amt;
    }
    return { income, expense, net: income - expense };
  }, [filtered]);

  return (
    <div className="flex flex-col gap-6">
      {/* Overview Stat strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-card bg-surface p-4 shadow-[var(--shadow)]">
          <div className="text-xs font-semibold text-muted">Total Income</div>
          <div className="mt-1 text-xl font-bold text-income">
            +{formatMoney(totals.income, activeCurrency)}
          </div>
        </div>
        <div className="rounded-card bg-surface p-4 shadow-[var(--shadow)]">
          <div className="text-xs font-semibold text-muted">Total Expenses</div>
          <div className="mt-1 text-xl font-bold text-expense">
            -{formatMoney(totals.expense, activeCurrency)}
          </div>
        </div>
        <div className="rounded-card bg-surface p-4 shadow-[var(--shadow)]">
          <div className="text-xs font-semibold text-muted">Net Cashflow</div>
          <div className={`mt-1 text-xl font-bold ${totals.net >= 0 ? "text-income" : "text-expense"}`}>
            {totals.net >= 0 ? "+" : ""}{formatMoney(totals.net, activeCurrency)}
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {/* Type Filter */}
          <div className="flex items-center rounded-full bg-surface-muted p-1 text-xs font-semibold">
            {["ALL", "EXPENSE", "INCOME", "TRANSFER"].map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTypeFilter(t)}
                className={`rounded-full px-3 py-1 transition ${
                  typeFilter === t
                    ? "bg-container text-on-container shadow-sm"
                    : "text-muted hover:text-fg"
                }`}
              >
                {t === "ALL" ? "All" : t[0] + t.slice(1).toLowerCase()}
              </button>
            ))}
          </div>

          {/* Category Dropdown */}
          <select
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value)}
            className="rounded-full bg-surface-muted px-3 py-1.5 text-xs text-fg outline-none focus:ring-2 focus:ring-accent"
          >
            <option value="ALL">All Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>

          {/* Account Dropdown */}
          <select
            value={accFilter}
            onChange={(e) => setAccFilter(e.target.value)}
            className="rounded-full bg-surface-muted px-3 py-1.5 text-xs text-fg outline-none focus:ring-2 focus:ring-accent"
          >
            <option value="ALL">All Accounts</option>
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>{a.name}</option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative flex-1 md:w-56">
            <input
              type="text"
              placeholder="Search transactions…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-full bg-surface-muted pl-9 pr-4 py-1.5 text-xs text-fg outline-none focus:ring-2 focus:ring-accent"
            />
            <div className="absolute left-3 top-1/2 -translate-y-1/2 text-muted">
              <AppIcon name="search" size={14} />
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenAdd}
            className="flex items-center gap-1.5 rounded-full bg-accent px-4 py-1.5 text-xs font-semibold text-on-accent transition hover:opacity-95"
          >
            <AppIcon name="add" size={14} />
            <span>Add</span>
          </button>
        </div>
      </div>

      {/* Transactions List extending to corners */}
      <div className="rounded-card bg-surface p-6 shadow-[var(--shadow)]">
        {filtered.length === 0 ? (
          <div className="py-16 text-center text-sm text-muted">
            No transactions found matching your criteria.
          </div>
        ) : (
          <div className="divide-y divide-surface-muted">
            {filtered.map((tx) => (
              <div key={tx.id} className="flex items-center justify-between py-3.5 hover:bg-surface-muted/30 px-2 rounded-lg transition">
                <div className="flex items-center gap-3">
                  <div
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-base"
                    style={{ backgroundColor: `${tx.category?.color || "#5b6b7f"}22` }}
                  >
                    <AppIcon name={(tx.category?.icon as any) || "transaction"} size={18} />
                  </div>
                  <div>
                    <div className="font-semibold text-sm text-fg">
                      {tx.description || tx.merchant || "Transaction"}
                    </div>
                    <div className="text-xs text-muted flex items-center gap-2 mt-0.5">
                      <span>{new Date(tx.date).toLocaleDateString()}</span>
                      {tx.category && (
                        <>
                          <span>•</span>
                          <span>{tx.category.name}</span>
                        </>
                      )}
                      {tx.account && (
                        <>
                          <span>•</span>
                          <span className="rounded-full bg-surface-muted px-2 py-0.5 text-[10px]">
                            {tx.account.name}
                          </span>
                        </>
                      )}
                      {tx.merchant && tx.description && (
                        <>
                          <span>•</span>
                          <span className="italic">{tx.merchant}</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-4">
                  <div
                    className={`font-bold text-sm ${
                      tx.type === "INCOME" ? "text-income" : "text-expense"
                    }`}
                  >
                    {tx.type === "INCOME" ? "+" : "-"}
                    {formatMoney(Number(tx.amount), tx.currency || activeCurrency)}
                  </div>

                  <button
                    type="button"
                    onClick={() => handleDelete(tx.id)}
                    className="text-muted hover:text-danger transition p-1"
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
    </div>
  );
}
