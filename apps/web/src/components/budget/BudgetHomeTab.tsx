"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AppIcon } from "@/components/icons/AppIcon";
import { formatMoney } from "@/lib/bankingSections";
import { DEFAULT_MONEY_PREFS, type HomeSectionId, type MoneyPrefs } from "@/lib/moneyPrefs";

type Props = {
  currency: string;
  accounts: any[];
  budgets: any[];
  goals: any[];
  subscriptions: any[];
  scheduled: any[];
  loans: any[];
  transactions: any[];
  onSelectTab: (tab: string) => void;
  onOpenAdd: () => void;
};

export function BudgetHomeTab({
  currency,
  accounts,
  budgets,
  goals,
  scheduled,
  loans,
  transactions,
  onSelectTab,
  onOpenAdd,
}: Props) {
  const [filterType, setFilterType] = useState<"ALL" | "EXPENSE" | "INCOME">("ALL");
  const [moneyPrefs, setMoneyPrefs] = useState<MoneyPrefs>(DEFAULT_MONEY_PREFS);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/preferences/money")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!cancelled && data) setMoneyPrefs(data);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const isVisible = (id: HomeSectionId) => !moneyPrefs.homeHidden.includes(id);

  const activeCurrency = currency === "ALL" ? "USD" : currency;

  // Compute active budget
  const activeBudget = budgets[0] ?? null;
  const budgetLimit = activeBudget ? Number(activeBudget.amount) : 0;

  // Calculate days left in month and daily spend allowance
  const now = new Date();
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const dayOfMonth = now.getDate();
  const daysRemaining = Math.max(1, daysInMonth - dayOfMonth);

  // Month-to-date spending
  const mtdSpent = useMemo(() => {
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    return transactions
      .filter((t) => t.type === "EXPENSE" && new Date(t.date) >= monthStart)
      .reduce((sum, t) => sum + (Number(t.amount) || 0), 0);
  }, [transactions, now]);

  const budgetLeft = Math.max(0, budgetLimit - mtdSpent);
  const dailyAllowance = budgetLimit > 0 ? (budgetLeft / daysRemaining).toFixed(2) : "0.00";
  const budgetPct = budgetLimit > 0 ? Math.min(100, Math.round((mtdSpent / budgetLimit) * 100)) : 0;
  const todayMarkerPct = Math.round((dayOfMonth / daysInMonth) * 100);

  // Quick stat totals
  const upcomingBills = useMemo(() => {
    return scheduled.filter((b) => !b.paid && new Date(b.dueDate) >= now);
  }, [scheduled, now]);
  const upcomingTotal = upcomingBills.reduce((sum, b) => sum + (Number(b.amount) || 0), 0);

  const overdueBills = useMemo(() => {
    return scheduled.filter((b) => !b.paid && new Date(b.dueDate) < now);
  }, [scheduled, now]);
  const overdueTotal = overdueBills.reduce((sum, b) => sum + (Number(b.amount) || 0), 0);

  const lentTotal = useMemo(() => {
    return loans
      .filter((l) => l.loanType === "lent" || l.loanType === "RECEIVABLE")
      .reduce((sum, l) => sum + (Number(l.currentBalance) || 0), 0);
  }, [loans]);

  const borrowedTotal = useMemo(() => {
    return loans
      .filter((l) => l.loanType !== "lent" && l.loanType !== "RECEIVABLE")
      .reduce((sum, l) => sum + (Number(l.currentBalance) || 0), 0);
  }, [loans]);

  // Filtered recent transactions
  const filteredTx = useMemo(() => {
    let list = transactions;
    if (filterType !== "ALL") {
      list = list.filter((t) => t.type === filterType);
    }
    return list.slice(0, 5);
  }, [transactions, filterType]);

  const primaryGoal = goals[0] ?? null;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold text-fg">Home</h2>
        <Link
          href="/settings?section=money"
          className="flex items-center gap-1.5 rounded-full bg-surface-muted px-3 py-1.5 text-xs font-semibold text-muted hover:text-fg hover:bg-surface-strong transition"
          title="Edit Home layout and money settings"
        >
          <AppIcon name="edit" size={13} />
          <span>Edit Home</span>
        </Link>
      </div>

      {/* 1. Connected Accounts Horizontal Reel */}
      {isVisible("accounts") && (
        <div className="flex items-center gap-3 overflow-x-auto pb-2">
          {accounts.map((acc) => {
            const accTxCount = transactions.filter(
              (t) => t.accountId === acc.id || t.account?.id === acc.id
            ).length;
            return (
              <div
                key={acc.id}
                onClick={() => onSelectTab("transactions")}
                className="group flex min-w-[170px] cursor-pointer flex-col justify-between rounded-card bg-surface p-4 shadow-[var(--shadow)] transition hover:shadow-md"
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-sm text-fg truncate">{acc.name}</span>
                  <span className="h-2.5 w-2.5 rounded-full bg-accent" />
                </div>
                <div className="mt-3">
                  <div className="text-lg font-bold text-fg">
                    {formatMoney(acc.openingBalance ?? 0, acc.currency || activeCurrency)}
                  </div>
                  <div className="text-xs text-muted">
                    {accTxCount} transaction{accTxCount === 1 ? "" : "s"}
                  </div>
                </div>
              </div>
            );
          })}

          <button
            type="button"
            onClick={onOpenAdd}
            className="flex min-w-[140px] flex-col items-center justify-center gap-1.5 rounded-card border-2 border-dashed border-surface-muted bg-surface/50 p-4 text-muted transition hover:border-accent hover:text-accent"
          >
            <AppIcon name="add" size={18} />
            <span className="text-xs font-semibold">Account / Add</span>
          </button>
        </div>
      )}

      {/* 2. Main Budget & Goal Cards */}
      {(isVisible("budgets") || isVisible("goals")) && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Active Budget Card */}
          {isVisible("budgets") && (
            <div className="relative flex flex-col justify-between rounded-card bg-surface p-6 shadow-[var(--shadow)]">
          <div>
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-xl font-bold text-fg">Budget</h3>
                <p className="mt-1 text-sm font-semibold text-fg">
                  {budgetLimit > 0 ? (
                    <>
                      <span className="text-lg font-bold">{formatMoney(budgetLeft, activeCurrency)}</span>{" "}
                      left of {formatMoney(budgetLimit, activeCurrency)}
                    </>
                  ) : (
                    "No budget set for this month"
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onSelectTab("budgets")}
                className="rounded-full p-2.5 bg-surface-muted text-muted hover:text-fg hover:bg-surface-strong transition"
                title="View Budgets"
              >
                <AppIcon name="analytics" size={18} />
              </button>
            </div>

            {/* Progress track with "Today" marker */}
            <div className="mt-6 mb-2">
              <div className="relative h-3 w-full rounded-full bg-surface-muted overflow-visible">
                <div
                  className={`h-full rounded-full transition-all ${
                    budgetPct > 100 ? "bg-danger" : budgetPct > 85 ? "bg-warning" : "bg-accent"
                  }`}
                  style={{ width: `${Math.min(100, budgetPct)}%` }}
                />
                {/* Today Marker */}
                <div
                  className="absolute -top-6 -translate-x-1/2 flex flex-col items-center"
                  style={{ left: `${todayMarkerPct}%` }}
                >
                  <span className="rounded bg-fg px-1.5 py-0.5 text-[9px] font-bold text-bg">
                    Today
                  </span>
                  <span className="h-2 w-0.5 bg-fg" />
                </div>
              </div>
              <div className="mt-2 flex justify-between text-xs text-muted">
                <span>{now.toLocaleString("default", { month: "short" })} 1</span>
                <span>{budgetPct}%</span>
                <span>{now.toLocaleString("default", { month: "short" })} {daysInMonth}</span>
              </div>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-surface-muted text-xs text-muted">
            {budgetLimit > 0 ? (
              <span>You can spend {formatMoney(Number(dailyAllowance), activeCurrency)}/day for {daysRemaining} more days</span>
            ) : (
              <button
                type="button"
                onClick={onOpenAdd}
                className="font-semibold text-accent hover:underline"
              >
                + Set up a monthly budget
              </button>
            )}
          </div>
            </div>
          )}

          {/* Primary Goal Card */}
          {isVisible("goals") && (
            <div className="flex flex-col justify-between rounded-card bg-surface p-6 shadow-[var(--shadow)]">
              <div>
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-xl font-bold text-fg">Savings Goal</h3>
                    <p className="mt-1 text-sm font-semibold text-fg">
                      {primaryGoal ? primaryGoal.name : "No active savings goal"}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSelectTab("goals")}
                    className="rounded-full p-2.5 bg-surface-muted text-muted hover:text-fg hover:bg-surface-strong transition"
                    title="View Goals"
                  >
                    <AppIcon name="target" size={18} />
                  </button>
                </div>

                {primaryGoal ? (
                  <div className="mt-6">
                    <div className="flex justify-between text-sm mb-1.5 font-bold">
                      <span>{formatMoney(primaryGoal.currentBalance ?? primaryGoal.currentAmount ?? 0, primaryGoal.currency || activeCurrency)}</span>
                      <span className="text-muted">Target: {formatMoney(primaryGoal.targetAmount, primaryGoal.currency || activeCurrency)}</span>
                    </div>
                    <div className="h-3 w-full rounded-full bg-surface-muted overflow-hidden">
                      <div
                        className="h-full rounded-full bg-income transition-all"
                        style={{
                          width: `${Math.min(
                            100,
                            Math.round(((primaryGoal.currentBalance ?? primaryGoal.currentAmount ?? 0) / primaryGoal.targetAmount) * 100)
                          )}%`,
                        }}
                      />
                    </div>
                    <div className="mt-2 text-xs text-muted">
                      {Math.round(((primaryGoal.currentBalance ?? primaryGoal.currentAmount ?? 0) / primaryGoal.targetAmount) * 100)}% achieved
                      {primaryGoal.targetDate ? ` · Target date: ${primaryGoal.targetDate}` : ""}
                    </div>
                  </div>
                ) : (
                  <div className="mt-6 flex flex-col items-center justify-center py-6 text-center text-muted">
                    <AppIcon name="target" size={28} className="opacity-40 mb-2" />
                    <p className="text-xs">Track a down payment, emergency fund, or vacation</p>
                  </div>
                )}
              </div>

              <div className="mt-4 pt-3 border-t border-surface-muted text-xs text-muted">
                <button
                  type="button"
                  onClick={() => onSelectTab("goals")}
                  className="font-semibold text-accent hover:underline"
                >
                  Manage all goals →
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 3. Four Quick Summary Cards (Upcoming, Overdue, Lent, Borrowed) */}
      {(isVisible("overdueUpcoming") || isVisible("loans")) && (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {isVisible("overdueUpcoming") && (
          <>
            {/* Upcoming */}
            <div
              onClick={() => onSelectTab("scheduled")}
              className="group cursor-pointer rounded-card bg-surface p-5 shadow-[var(--shadow)] transition hover:shadow-md"
            >
              <div className="text-xs font-semibold text-muted">Upcoming</div>
              <div className="mt-1 text-xl font-bold text-accent">
                {formatMoney(upcomingTotal, activeCurrency)}
              </div>
              <div className="mt-1 text-xs text-muted">
                {upcomingBills.length} transaction{upcomingBills.length === 1 ? "" : "s"}
              </div>
            </div>

            {/* Overdue */}
            <div
              onClick={() => onSelectTab("scheduled")}
              className="group cursor-pointer rounded-card bg-surface p-5 shadow-[var(--shadow)] transition hover:shadow-md"
            >
              <div className="text-xs font-semibold text-muted">Overdue</div>
              <div className="mt-1 text-xl font-bold text-danger">
                {formatMoney(overdueTotal, activeCurrency)}
              </div>
              <div className="mt-1 text-xs text-muted">
                {overdueBills.length} transaction{overdueBills.length === 1 ? "" : "s"}
              </div>
            </div>
          </>
        )}

        {isVisible("loans") && (
          <>
            {/* Lent */}
            <div
              onClick={() => onSelectTab("loans")}
              className="group cursor-pointer rounded-card bg-surface p-5 shadow-[var(--shadow)] transition hover:shadow-md"
            >
              <div className="text-xs font-semibold text-muted">Lent (Owed to me)</div>
              <div className="mt-1 text-xl font-bold text-income">
                {formatMoney(lentTotal, activeCurrency)}
              </div>
              <div className="mt-1 text-xs text-muted">Money to receive</div>
            </div>

            {/* Borrowed */}
            <div
              onClick={() => onSelectTab("loans")}
              className="group cursor-pointer rounded-card bg-surface p-5 shadow-[var(--shadow)] transition hover:shadow-md"
            >
              <div className="text-xs font-semibold text-muted">Borrowed (I owe)</div>
              <div className="mt-1 text-xl font-bold text-expense">
                {formatMoney(borrowedTotal, activeCurrency)}
              </div>
              <div className="mt-1 text-xs text-muted">Total outstanding debt</div>
            </div>
          </>
        )}
      </div>
      )}

      {/* 4. Recent Transactions Overview */}
      {isVisible("transactions") && (
      <div className="rounded-card bg-surface p-6 shadow-[var(--shadow)]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-surface-muted">
          <div className="flex items-center gap-2">
            <h3 className="text-lg font-bold text-fg">Recent Transactions</h3>
          </div>

          <div className="flex items-center gap-1 rounded-full bg-surface-muted p-1 text-xs font-semibold">
            {(["ALL", "EXPENSE", "INCOME"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setFilterType(t)}
                className={`rounded-full px-4 py-1 transition ${
                  filterType === t
                    ? "bg-container text-on-container shadow-sm"
                    : "text-muted hover:text-fg"
                }`}
              >
                {t[0] + t.slice(1).toLowerCase()}
              </button>
            ))}
          </div>
        </div>

        {filteredTx.length === 0 ? (
          <div className="py-12 text-center text-sm text-muted">
            No transactions in this view.
          </div>
        ) : (
          <div className="divide-y divide-surface-muted">
            {filteredTx.map((tx) => (
              <div key={tx.id} className="flex items-center justify-between py-3.5">
                <div className="flex items-center gap-3">
                  <div
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-base"
                    style={{ backgroundColor: `${tx.category?.color || "#5b6b7f"}22` }}
                  >
                    <AppIcon name={tx.category?.icon || "cart"} size={18} />
                  </div>
                  <div>
                    <div className="font-semibold text-sm text-fg">
                      {tx.description || tx.merchant || "Transaction"}
                    </div>
                    <div className="text-xs text-muted flex items-center gap-2">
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
                    </div>
                  </div>
                </div>

                <div
                  className={`font-bold text-sm ${
                    tx.type === "INCOME" ? "text-income" : "text-expense"
                  }`}
                >
                  {tx.type === "INCOME" ? "+" : "-"}
                  {formatMoney(Number(tx.amount), tx.currency || activeCurrency)}
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="mt-4 pt-3 border-t border-surface-muted text-center">
          <button
            type="button"
            onClick={() => onSelectTab("transactions")}
            className="text-xs font-semibold text-accent hover:underline"
          >
            View All Transactions →
          </button>
        </div>
      </div>
      )}
    </div>
  );
}
