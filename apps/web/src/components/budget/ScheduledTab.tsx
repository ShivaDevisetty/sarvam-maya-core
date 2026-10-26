"use client";

import { useMemo, useState } from "react";
import { AppIcon } from "@/components/icons/AppIcon";
import { formatMoney } from "@/lib/bankingSections";

type BillItem = {
  id: string;
  name: string;
  amount: number;
  currency: string;
  dueDate: string;
  recurring: string | boolean;
  paid: string | boolean;
  shared?: string | boolean;
};

type Props = {
  scheduled: BillItem[];
  currency: string;
  onRefresh: () => void;
  onOpenAdd: () => void;
};

export function ScheduledTab({
  scheduled,
  currency,
  onRefresh,
  onOpenAdd,
}: Props) {
  const [filter, setFilter] = useState<"all" | "unpaid" | "overdue" | "paid">("unpaid");
  const [search, setSearch] = useState("");

  const activeCurrency = currency === "ALL" ? "USD" : currency;
  const now = new Date();

  // Filtered bills
  const filtered = useMemo(() => {
    return scheduled.filter((b) => {
      const isPaid = b.paid === "true" || b.paid === true;
      const isOverdue = !isPaid && new Date(b.dueDate) < now;

      if (filter === "unpaid" && isPaid) return false;
      if (filter === "paid" && !isPaid) return false;
      if (filter === "overdue" && !isOverdue) return false;

      if (search.trim()) {
        const q = search.toLowerCase();
        return b.name.toLowerCase().includes(q);
      }
      return true;
    });
  }, [scheduled, filter, search, now]);

  // Upcoming and overdue calculations
  const upcomingTotal = useMemo(() => {
    return scheduled
      .filter((b) => !(b.paid === "true" || b.paid === true) && new Date(b.dueDate) >= now)
      .reduce((sum, b) => sum + (Number(b.amount) || 0), 0);
  }, [scheduled, now]);

  const overdueTotal = useMemo(() => {
    return scheduled
      .filter((b) => !(b.paid === "true" || b.paid === true) && new Date(b.dueDate) < now)
      .reduce((sum, b) => sum + (Number(b.amount) || 0), 0);
  }, [scheduled, now]);

  async function handleTogglePaid(bill: BillItem) {
    const isPaid = bill.paid === "true" || bill.paid === true;
    const res = await fetch("/api/budget/scheduled", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: bill.id,
        paid: !isPaid,
      }),
    });
    if (res.ok) onRefresh();
  }

  async function handleDelete(id: string) {
    if (!window.confirm("Delete this scheduled bill?")) return;
    const res = await fetch(`/api/budget/scheduled?id=${id}`, { method: "DELETE" });
    if (res.ok) onRefresh();
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Top Metric Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="rounded-card bg-surface p-5 shadow-[var(--shadow)]">
          <div className="text-xs font-semibold text-muted">Upcoming Bills</div>
          <div className="mt-1 text-2xl font-bold text-accent">
            {formatMoney(upcomingTotal, activeCurrency)}
          </div>
          <div className="mt-1 text-xs text-muted">Pending scheduled payments</div>
        </div>

        <div className="rounded-card bg-surface p-5 shadow-[var(--shadow)]">
          <div className="text-xs font-semibold text-muted">Overdue Payments</div>
          <div className="mt-1 text-2xl font-bold text-danger">
            {formatMoney(overdueTotal, activeCurrency)}
          </div>
          <div className="mt-1 text-xs text-muted">Past scheduled due dates</div>
        </div>

        <div className="rounded-card bg-surface p-5 shadow-[var(--shadow)]">
          <div className="text-xs font-semibold text-muted">Total Scheduled</div>
          <div className="mt-1 text-2xl font-bold text-fg">
            {scheduled.length}
          </div>
          <div className="mt-1 text-xs text-muted">Bills and recurring payments</div>
        </div>
      </div>

      {/* Action / Controls Header */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="flex items-center gap-2 w-full sm:w-auto">
          <div className="flex items-center rounded-full bg-surface-muted p-1 text-xs font-semibold">
            {(["unpaid", "overdue", "paid", "all"] as const).map((opt) => (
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
              placeholder="Search bills…"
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
          <span>Add Bill</span>
        </button>
      </div>

      {/* Scheduled Bills Grid extending to corners */}
      {filtered.length === 0 ? (
        <div className="rounded-card bg-surface p-12 text-center text-sm text-muted shadow-[var(--shadow)]">
          No scheduled bills found.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((bill) => {
            const isPaid = bill.paid === "true" || bill.paid === true;
            const dueDate = new Date(bill.dueDate);
            const isOverdue = !isPaid && dueDate < now;
            const diffDays = Math.ceil((dueDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));

            return (
              <div
                key={bill.id}
                className={`flex flex-col justify-between rounded-card bg-surface p-5 shadow-[var(--shadow)] transition hover:shadow-md ${
                  isPaid ? "opacity-60" : ""
                }`}
              >
                <div>
                  <div className="flex items-start justify-between">
                    <div>
                      <h4 className="font-bold text-base text-fg">{bill.name}</h4>
                      <div className="flex items-center gap-1.5 mt-1">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                            isPaid
                              ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                              : isOverdue
                              ? "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300"
                              : "bg-surface-muted text-muted"
                          }`}
                        >
                          {isPaid ? "Paid" : isOverdue ? "Overdue" : diffDays === 0 ? "Due Today" : `Due in ${diffDays}d`}
                        </span>

                        {(bill.recurring === "true" || bill.recurring === true) && (
                          <span className="rounded-full bg-container px-2 py-0.5 text-[10px] font-semibold text-on-container">
                            Recurring
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="text-right">
                      <div className="text-lg font-bold text-fg">
                        {formatMoney(Number(bill.amount), bill.currency || activeCurrency)}
                      </div>
                      <div className="text-[11px] text-muted">
                        {dueDate.toLocaleDateString()}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-surface-muted flex items-center justify-between text-xs">
                  <button
                    type="button"
                    onClick={() => handleTogglePaid(bill)}
                    className={`font-semibold ${
                      isPaid ? "text-muted hover:text-fg" : "text-income hover:underline"
                    }`}
                  >
                    {isPaid ? "Mark Unpaid" : "✓ Mark as Paid"}
                  </button>

                  <div className="flex items-center gap-3 text-muted">
                    <button
                      type="button"
                      onClick={() => handleDelete(bill.id)}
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
