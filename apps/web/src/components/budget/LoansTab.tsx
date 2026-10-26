"use client";

import { useMemo, useState } from "react";
import { AppIcon } from "@/components/icons/AppIcon";
import { formatMoney } from "@/lib/bankingSections";

type LoanItem = {
  id: string;
  lender: string;
  loanType?: string;
  currency?: string;
  currentBalance: number;
  originalAmount?: number;
  interestRate?: number;
  monthlyPayment?: number;
  startDate?: string;
  endDate?: string;
  notes?: string;
};

type Props = {
  loans: LoanItem[];
  currency: string;
  onRefresh: () => void;
  onOpenAdd: () => void;
};

export function LoansTab({ loans, currency, onRefresh, onOpenAdd }: Props) {
  const [filter, setFilter] = useState<"all" | "lent" | "borrowed">("all");
  const [search, setSearch] = useState("");
  const [payingLoan, setPayingLoan] = useState<LoanItem | null>(null);
  const [payAmount, setPayAmount] = useState("");

  const activeCurrency = currency === "ALL" ? "USD" : currency;

  // Filtered loans
  const filtered = useMemo(() => {
    return loans.filter((l) => {
      const isLent = l.loanType === "lent" || l.loanType === "RECEIVABLE";
      if (filter === "lent" && !isLent) return false;
      if (filter === "borrowed" && isLent) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          l.lender.toLowerCase().includes(q) ||
          (l.notes && l.notes.toLowerCase().includes(q))
        );
      }
      return true;
    });
  }, [loans, filter, search]);

  // Overall total
  const totalBalance = useMemo(() => {
    return filtered.reduce((sum, l) => sum + (Number(l.currentBalance) || 0), 0);
  }, [filtered]);

  async function handleDelete(id: string) {
    if (!window.confirm("Are you sure you want to delete this loan?")) return;
    const res = await fetch(`/api/budget/loans?id=${id}`, { method: "DELETE" });
    if (res.ok) onRefresh();
  }

  async function handleRecordPayment(e: React.FormEvent) {
    e.preventDefault();
    if (!payingLoan) return;
    const payment = parseFloat(payAmount);
    if (isNaN(payment) || payment <= 0) return;

    const newBalance = Math.max(0, Number(payingLoan.currentBalance) - payment);
    const res = await fetch("/api/budget/loans", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: payingLoan.id,
        currentBalance: newBalance,
      }),
    });
    if (res.ok) {
      setPayingLoan(null);
      setPayAmount("");
      onRefresh();
    }
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Top Headline Block matching Cashew's Loans design */}
      <div className="flex flex-col items-center justify-center text-center py-6">
        <h2 className="text-2xl font-bold text-fg">Loans</h2>
        <div className="mt-2 text-4xl font-extrabold tracking-tight text-fg">
          {formatMoney(totalBalance, activeCurrency)}
        </div>
        <p className="mt-1 text-sm text-muted">
          {filtered.length} transaction{filtered.length === 1 ? "" : "s"}
        </p>

        {/* Segmented Filter Pills & Search */}
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <div className="flex items-center rounded-full bg-surface-muted p-1 text-xs font-semibold">
            {(["all", "lent", "borrowed"] as const).map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => setFilter(opt)}
                className={`rounded-full px-6 py-1.5 transition ${
                  filter === opt
                    ? "bg-container text-on-container shadow-sm"
                    : "text-muted hover:text-fg"
                }`}
              >
                {opt === "all" ? "All" : opt === "lent" ? "Lent" : "Borrowed"}
              </button>
            ))}
          </div>

          <div className="relative">
            <input
              type="text"
              placeholder="Search loans…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="rounded-full bg-surface-muted pl-9 pr-4 py-1.5 text-xs text-fg outline-none focus:ring-2 focus:ring-accent"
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
            <span>Add Loan</span>
          </button>
        </div>
      </div>

      {/* Loans Grid extending to corners */}
      {filtered.length === 0 ? (
        <div className="rounded-card bg-surface p-12 text-center text-sm text-muted shadow-[var(--shadow)]">
          No loans recorded in this view.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((l) => {
            const isLent = l.loanType === "lent" || l.loanType === "RECEIVABLE";
            return (
              <div
                key={l.id}
                className="flex flex-col justify-between rounded-card bg-surface p-5 shadow-[var(--shadow)] transition hover:shadow-md"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h4 className="font-bold text-base text-fg">{l.lender}</h4>
                      <span
                        className={`inline-block mt-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                          isLent
                            ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                            : "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300"
                        }`}
                      >
                        {isLent ? "Lent (Receivable)" : "Borrowed (Payable)"}
                      </span>
                    </div>

                    <div className="text-right">
                      <div className="text-lg font-bold text-fg">
                        {formatMoney(l.currentBalance, l.currency || activeCurrency)}
                      </div>
                      {l.originalAmount && l.originalAmount !== l.currentBalance && (
                        <div className="text-[11px] text-muted line-through">
                          Orig: {formatMoney(l.originalAmount, l.currency || activeCurrency)}
                        </div>
                      )}
                    </div>
                  </div>

                  {l.notes && (
                    <p className="mt-3 text-xs text-muted line-clamp-2">
                      {l.notes}
                    </p>
                  )}

                  {l.monthlyPayment && (
                    <div className="mt-2 text-xs text-muted">
                      Monthly payment: {formatMoney(l.monthlyPayment, l.currency || activeCurrency)}
                    </div>
                  )}
                </div>

                <div className="mt-4 pt-3 border-t border-surface-muted flex items-center justify-between text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setPayingLoan(l);
                      setPayAmount("");
                    }}
                    className="font-semibold text-accent hover:underline"
                  >
                    Record Payment
                  </button>

                  <div className="flex items-center gap-3 text-muted">
                    <button
                      type="button"
                      onClick={() => onOpenAdd()}
                      className="hover:text-fg"
                      title="Edit"
                    >
                      <AppIcon name="edit" size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(l.id)}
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

      {/* Record Payment Dialog */}
      {payingLoan && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm rounded-card bg-surface p-6 shadow-2xl">
            <h3 className="text-lg font-bold text-fg">Record Loan Payment</h3>
            <p className="mt-1 text-xs text-muted">
              {payingLoan.lender} • Outstanding: {formatMoney(payingLoan.currentBalance, payingLoan.currency || activeCurrency)}
            </p>

            <form onSubmit={handleRecordPayment} className="mt-4 flex flex-col gap-3">
              <div>
                <label className="block text-xs font-medium text-muted mb-1">Payment Amount</label>
                <input
                  type="number"
                  step="0.01"
                  required
                  placeholder="0.00"
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  className="w-full rounded-[15px] bg-surface-muted px-4 py-2 text-sm text-fg outline-none focus:ring-2 focus:ring-accent"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPayingLoan(null)}
                  className="rounded-full px-4 py-1.5 text-xs font-semibold text-muted hover:bg-surface-muted"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-full bg-accent px-5 py-1.5 text-xs font-semibold text-on-accent"
                >
                  Save Payment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
