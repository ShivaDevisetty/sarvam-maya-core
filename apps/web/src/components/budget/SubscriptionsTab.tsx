"use client";

import { useMemo, useState } from "react";
import { AppIcon } from "@/components/icons/AppIcon";
import { formatMoney } from "@/lib/bankingSections";

type SubscriptionItem = {
  id: string;
  name: string;
  amount: number;
  currency: string;
  billingCycle: string;
  nextRenewal: string;
  active: string | boolean;
  notes?: string;
};

type Props = {
  subscriptions: SubscriptionItem[];
  currency: string;
  onRefresh: () => void;
  onOpenAdd: () => void;
};

export function SubscriptionsTab({
  subscriptions,
  currency,
  onRefresh,
  onOpenAdd,
}: Props) {
  const [filter, setFilter] = useState<"all" | "active" | "inactive">("all");
  const [search, setSearch] = useState("");

  const activeCurrency = currency === "ALL" ? "USD" : currency;

  // Filtered list
  const filtered = useMemo(() => {
    return subscriptions.filter((s) => {
      const isActive = s.active === "true" || s.active === true;
      if (filter === "active" && !isActive) return false;
      if (filter === "inactive" && isActive) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return s.name.toLowerCase().includes(q) || (s.notes && s.notes.toLowerCase().includes(q));
      }
      return true;
    });
  }, [subscriptions, filter, search]);

  // Monthly expenditure calculation
  const monthlyTotal = useMemo(() => {
    return subscriptions
      .filter((s) => s.active === "true" || s.active === true)
      .reduce((sum, s) => {
        const amt = Number(s.amount) || 0;
        if (s.billingCycle === "yearly") return sum + amt / 12;
        if (s.billingCycle === "quarterly") return sum + amt / 3;
        if (s.billingCycle === "weekly") return sum + amt * 4.33;
        return sum + amt;
      }, 0);
  }, [subscriptions]);

  const yearlyTotal = monthlyTotal * 12;

  async function handleToggleActive(sub: SubscriptionItem) {
    const currentActive = sub.active === "true" || sub.active === true;
    const res = await fetch("/api/budget/subscriptions", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: sub.id,
        active: !currentActive,
      }),
    });
    if (res.ok) onRefresh();
  }

  async function handleDelete(id: string) {
    if (!window.confirm("Delete this subscription?")) return;
    const res = await fetch(`/api/budget/subscriptions?id=${id}`, { method: "DELETE" });
    if (res.ok) onRefresh();
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Top Metric Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="rounded-card bg-surface p-5 shadow-[var(--shadow)]">
          <div className="text-xs font-semibold text-muted">Monthly Cost</div>
          <div className="mt-1 text-2xl font-bold text-fg">
            {formatMoney(monthlyTotal, activeCurrency)}
          </div>
          <div className="mt-1 text-xs text-muted">Active subscriptions normalized to month</div>
        </div>

        <div className="rounded-card bg-surface p-5 shadow-[var(--shadow)]">
          <div className="text-xs font-semibold text-muted">Yearly Projected</div>
          <div className="mt-1 text-2xl font-bold text-fg">
            {formatMoney(yearlyTotal, activeCurrency)}
          </div>
          <div className="mt-1 text-xs text-muted">Annual recurring spend</div>
        </div>

        <div className="rounded-card bg-surface p-5 shadow-[var(--shadow)]">
          <div className="text-xs font-semibold text-muted">Active Services</div>
          <div className="mt-1 text-2xl font-bold text-accent">
            {subscriptions.filter((s) => s.active === "true" || s.active === true).length}
          </div>
          <div className="mt-1 text-xs text-muted">
            of {subscriptions.length} tracked service{subscriptions.length === 1 ? "" : "s"}
          </div>
        </div>
      </div>

      {/* Action / Controls Header */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="flex items-center gap-2 w-full sm:w-auto">
          <div className="flex items-center rounded-full bg-surface-muted p-1 text-xs font-semibold">
            {(["all", "active", "inactive"] as const).map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => setFilter(opt)}
                className={`rounded-full px-4 py-1.5 transition ${
                  filter === opt
                    ? "bg-container text-on-container shadow-sm"
                    : "text-muted hover:text-fg"
                }`}
              >
                {opt[0].toUpperCase() + opt.slice(1)}
              </button>
            ))}
          </div>

          <div className="relative flex-1 sm:w-64">
            <input
              type="text"
              placeholder="Search subscriptions…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-full bg-surface-muted pl-9 pr-4 py-1.5 text-xs text-fg outline-none focus:ring-2 focus:ring-accent"
            />
            <div className="absolute left-3 top-1/2 -translate-y-1/2 text-muted">
              <AppIcon name="search" size={14} />
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenAdd}
          className="flex items-center gap-1.5 rounded-full bg-accent px-5 py-2 text-xs font-semibold text-on-accent transition hover:opacity-95 self-end sm:self-auto"
        >
          <AppIcon name="add" size={14} />
          <span>Add Subscription</span>
        </button>
      </div>

      {/* Subscriptions Grid extending to corners */}
      {filtered.length === 0 ? (
        <div className="rounded-card bg-surface p-12 text-center text-sm text-muted shadow-[var(--shadow)]">
          No subscriptions found.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((sub) => {
            const isActive = sub.active === "true" || sub.active === true;
            return (
              <div
                key={sub.id}
                className={`flex flex-col justify-between rounded-card bg-surface p-5 shadow-[var(--shadow)] transition hover:shadow-md ${
                  !isActive ? "opacity-60" : ""
                }`}
              >
                <div>
                  <div className="flex items-start justify-between">
                    <div>
                      <h4 className="font-bold text-base text-fg">{sub.name}</h4>
                      <span className="inline-block mt-0.5 rounded-full bg-surface-muted px-2.5 py-0.5 text-[10px] font-semibold text-muted">
                        {sub.billingCycle}
                      </span>
                    </div>

                    <div className="text-right">
                      <div className="text-lg font-bold text-fg">
                        {formatMoney(Number(sub.amount), sub.currency || activeCurrency)}
                      </div>
                      <div className="text-[10px] text-muted">/{sub.billingCycle}</div>
                    </div>
                  </div>

                  {sub.notes && (
                    <p className="mt-3 text-xs text-muted line-clamp-2">{sub.notes}</p>
                  )}

                  <div className="mt-3 flex items-center justify-between text-xs text-muted">
                    <span>Next Renewal:</span>
                    <span className="font-semibold text-fg">
                      {sub.nextRenewal ? new Date(sub.nextRenewal).toLocaleDateString() : "Not set"}
                    </span>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-surface-muted flex items-center justify-between text-xs">
                  <button
                    type="button"
                    onClick={() => handleToggleActive(sub)}
                    className={`font-semibold ${
                      isActive ? "text-muted hover:text-danger" : "text-accent hover:underline"
                    }`}
                  >
                    {isActive ? "Pause" : "Activate"}
                  </button>

                  <div className="flex items-center gap-3 text-muted">
                    <button
                      type="button"
                      onClick={() => handleDelete(sub.id)}
                      className="hover:text-danger"
                      title="Delete"
                    >
                      <AppIcon name="delete" size={14} />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
