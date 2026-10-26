"use client";

import { useState } from "react";
import Link from "next/link";
import { AppIcon } from "@/components/icons/AppIcon";
import { formatMoney } from "@/lib/bankingSections";

type Props = {
  categories: any[];
  accounts: any[];
  currency: string;
  onRefresh: () => void;
};

export function EditDataTab({ categories, accounts, currency, onRefresh }: Props) {
  const [section, setSection] = useState<"categories" | "titles" | "accounts">("categories");
  const [newCatName, setNewCatName] = useState("");
  const newCatIcon = "cart";
  const newCatColor = "#00b37e";
  const [newCatIncome, setNewCatIncome] = useState(false);
  const [loading, setLoading] = useState(false);

  const activeCurrency = currency === "ALL" ? "USD" : currency;

  async function handleAddCategory(e: React.FormEvent) {
    e.preventDefault();
    if (!newCatName.trim()) return;
    setLoading(true);
    try {
      const res = await fetch("/api/expenses/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newCatName.trim(),
          icon: newCatIcon,
          color: newCatColor,
          isIncome: newCatIncome,
        }),
      });
      if (res.ok) {
        setNewCatName("");
        onRefresh();
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleDeleteCategory(id: string) {
    if (!window.confirm("Delete this category? Transactions using it will become uncategorized.")) return;
    const res = await fetch(`/api/expenses/categories/${id}`, { method: "DELETE" });
    if (res.ok) onRefresh();
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Sub-navigation */}
      <div className="flex items-center gap-2">
        {(["categories", "titles", "accounts"] as const).map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setSection(s)}
            className={`rounded-full px-5 py-2 text-xs font-semibold transition ${
              section === s
                ? "bg-container text-on-container shadow-sm"
                : "bg-surface-muted text-muted hover:text-fg"
            }`}
          >
            {s[0].toUpperCase() + s.slice(1)}
          </button>
        ))}
      </div>

      {section === "categories" && (
        <div className="flex flex-col gap-6">
          {/* Add Category Form */}
          <div className="rounded-card bg-surface p-6 shadow-[var(--shadow)]">
            <h4 className="text-base font-bold text-fg mb-4">Add Category</h4>
            <form onSubmit={handleAddCategory} className="flex flex-wrap items-center gap-3">
              <input
                type="text"
                placeholder="Category name"
                required
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
                className="rounded-[15px] bg-surface-muted px-4 py-2 text-sm text-fg outline-none focus:ring-2 focus:ring-accent flex-1 min-w-[200px]"
              />

              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="catIncome"
                  checked={newCatIncome}
                  onChange={(e) => setNewCatIncome(e.target.checked)}
                  className="rounded text-accent focus:ring-accent"
                />
                <label htmlFor="catIncome" className="text-xs text-fg font-medium">Income Category</label>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="rounded-full bg-accent px-6 py-2 text-xs font-semibold text-on-accent transition hover:opacity-95 disabled:opacity-50"
              >
                {loading ? "Adding…" : "Add Category"}
              </button>
            </form>
          </div>

          {/* Categories List */}
          <div className="rounded-card bg-surface p-6 shadow-[var(--shadow)]">
            <h4 className="text-base font-bold text-fg mb-4">All Categories ({categories.length})</h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
              {categories.map((c) => (
                <div
                  key={c.id}
                  className="flex items-center justify-between rounded-xl bg-surface-muted p-3"
                >
                  <div className="flex items-center gap-2.5">
                    <div
                      className="flex h-8 w-8 items-center justify-center rounded-full text-sm"
                      style={{ backgroundColor: `${c.color || "#5b6b7f"}22` }}
                    >
                      <AppIcon name={c.icon || "cart"} size={16} />
                    </div>
                    <span className="font-semibold text-xs text-fg">{c.name}</span>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleDeleteCategory(c.id)}
                    className="text-muted hover:text-danger p-1"
                    title="Delete"
                  >
                    <AppIcon name="delete" size={13} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {section === "titles" && (
        <div className="rounded-card bg-surface p-6 shadow-[var(--shadow)]">
          <h4 className="text-base font-bold text-fg mb-2">Merchant Auto-Categorization Titles</h4>
          <p className="text-xs text-muted mb-6">
            Configure rules to automatically associate recurring merchants (e.g. &quot;Uber&quot;, &quot;Starbucks&quot;) with specific categories.
          </p>
          <div className="rounded-xl border border-dashed border-surface-muted p-8 text-center text-xs text-muted">
            Auto-rules learn automatically from your categorized transactions. When you categorize a merchant twice, future imports and quick entries auto-select the matching category.
          </div>
        </div>
      )}

      {section === "accounts" && (
        <div className="rounded-card bg-surface p-6 shadow-[var(--shadow)]">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h4 className="text-base font-bold text-fg">Linked Financial Accounts</h4>
              <p className="text-xs text-muted">Unified accounts shared between Budget and Net Worth</p>
            </div>
            <Link
              href="/banking"
              className="rounded-full bg-accent px-4 py-1.5 text-xs font-semibold text-on-accent transition hover:opacity-95"
            >
              Open Net Worth →
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
            {accounts.map((acc) => (
              <div key={acc.id} className="rounded-xl bg-surface-muted p-4">
                <div className="font-bold text-sm text-fg">{acc.name}</div>
                <div className="text-xs text-muted mt-0.5">{acc.kind}</div>
                <div className="text-lg font-extrabold text-fg mt-2">
                  {formatMoney(acc.openingBalance ?? 0, acc.currency || activeCurrency)}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
