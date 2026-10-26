"use client";

import { useState } from "react";
import { AppIcon } from "@/components/icons/AppIcon";
import { formatMoney } from "@/lib/bankingSections";

type GoalItem = {
  id: string;
  name: string;
  targetAmount: number;
  currentAmount: number;
  currency: string;
  targetDate?: string | null;
  colour?: string | null;
  notes?: string | null;
  pinned: boolean;
};

type Props = {
  goals: GoalItem[];
  currency: string;
  onRefresh: () => void;
  onOpenAdd: () => void;
};

export function GoalsTab({ goals, currency, onRefresh, onOpenAdd }: Props) {
  const [adjustingGoal, setAdjustingGoal] = useState<GoalItem | null>(null);
  const [adjustAmount, setAdjustAmount] = useState("");
  const [isDeposit, setIsDeposit] = useState(true);

  const activeCurrency = currency === "ALL" ? "USD" : currency;

  async function handleTogglePin(goal: GoalItem) {
    const res = await fetch("/api/budget/goals", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: goal.id,
        pinned: !goal.pinned,
      }),
    });
    if (res.ok) onRefresh();
  }

  async function handleDelete(id: string) {
    if (!window.confirm("Delete this savings goal?")) return;
    const res = await fetch(`/api/budget/goals?id=${id}`, { method: "DELETE" });
    if (res.ok) onRefresh();
  }

  async function handleAdjustSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!adjustingGoal) return;
    const val = parseFloat(adjustAmount);
    if (isNaN(val) || val <= 0) return;

    const newAmount = isDeposit
      ? Number(adjustingGoal.currentAmount) + val
      : Math.max(0, Number(adjustingGoal.currentAmount) - val);

    const res = await fetch("/api/budget/goals", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: adjustingGoal.id,
        currentAmount: newAmount,
      }),
    });
    if (res.ok) {
      setAdjustingGoal(null);
      setAdjustAmount("");
      onRefresh();
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h3 className="text-xl font-bold text-fg">Savings Goals</h3>
        <button
          type="button"
          onClick={onOpenAdd}
          className="flex items-center gap-1.5 rounded-full bg-accent px-5 py-2 text-xs font-semibold text-on-accent transition hover:opacity-95"
        >
          <AppIcon name="add" size={14} />
          <span>New Goal</span>
        </button>
      </div>

      {goals.length === 0 ? (
        <div className="rounded-card bg-surface p-12 text-center text-sm text-muted shadow-[var(--shadow)]">
          No savings goals yet. Create a goal to save towards big milestones.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {goals.map((goal) => {
            const pct = Math.min(
              100,
              Math.round((Number(goal.currentAmount) / Number(goal.targetAmount)) * 100)
            );
            return (
              <div
                key={goal.id}
                className="flex flex-col justify-between rounded-card bg-surface p-6 shadow-[var(--shadow)] transition hover:shadow-md"
              >
                <div>
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="font-bold text-base text-fg">{goal.name}</h4>
                        {goal.pinned && (
                          <span className="rounded-full bg-container px-2 py-0.5 text-[9px] font-bold text-on-container">
                            PINNED
                          </span>
                        )}
                      </div>
                      {goal.targetDate && (
                        <div className="mt-0.5 text-xs text-muted">
                          Target: {new Date(goal.targetDate).toLocaleDateString()}
                        </div>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => handleTogglePin(goal)}
                      className={`rounded-full p-1.5 text-muted hover:text-fg transition ${
                        goal.pinned ? "text-accent" : ""
                      }`}
                    >
                      <AppIcon name="star" size={16} />
                    </button>
                  </div>

                  <div className="mt-4 flex items-baseline justify-between">
                    <span className="text-2xl font-extrabold text-fg">
                      {formatMoney(Number(goal.currentAmount), goal.currency || activeCurrency)}
                    </span>
                    <span className="text-xs text-muted">
                      of {formatMoney(Number(goal.targetAmount), goal.currency || activeCurrency)}
                    </span>
                  </div>

                  <div className="mt-3">
                    <div className="h-3 w-full rounded-full bg-surface-muted overflow-hidden">
                      <div
                        className="h-full rounded-full bg-income transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <div className="mt-2 flex justify-between text-xs text-muted">
                      <span>{pct}% saved</span>
                      <span>
                        {formatMoney(
                          Math.max(0, Number(goal.targetAmount) - Number(goal.currentAmount)),
                          goal.currency || activeCurrency
                        )}{" "}
                        to go
                      </span>
                    </div>
                  </div>

                  {goal.notes && (
                    <p className="mt-3 text-xs text-muted line-clamp-2">{goal.notes}</p>
                  )}
                </div>

                <div className="mt-5 pt-3 border-t border-surface-muted flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setAdjustingGoal(goal);
                        setIsDeposit(true);
                      }}
                      className="font-semibold text-income hover:underline"
                    >
                      + Deposit
                    </button>
                    <span className="text-muted">•</span>
                    <button
                      type="button"
                      onClick={() => {
                        setAdjustingGoal(goal);
                        setIsDeposit(false);
                      }}
                      className="font-semibold text-muted hover:text-fg"
                    >
                      - Withdraw
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleDelete(goal.id)}
                    className="text-muted hover:text-danger"
                    title="Delete"
                  >
                    <AppIcon name="delete" size={14} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Adjust Goal Modal */}
      {adjustingGoal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm rounded-card bg-surface p-6 shadow-2xl">
            <h3 className="text-lg font-bold text-fg">
              {isDeposit ? "Deposit into" : "Withdraw from"} {adjustingGoal.name}
            </h3>
            <p className="mt-1 text-xs text-muted">
              Current balance: {formatMoney(Number(adjustingGoal.currentAmount), adjustingGoal.currency || activeCurrency)}
            </p>

            <form onSubmit={handleAdjustSubmit} className="mt-4 flex flex-col gap-3">
              <div>
                <label className="block text-xs font-medium text-muted mb-1">Amount</label>
                <input
                  type="number"
                  step="0.01"
                  required
                  placeholder="0.00"
                  value={adjustAmount}
                  onChange={(e) => setAdjustAmount(e.target.value)}
                  className="w-full rounded-[15px] bg-surface-muted px-4 py-2 text-sm text-fg outline-none focus:ring-2 focus:ring-accent"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setAdjustingGoal(null)}
                  className="rounded-full px-4 py-1.5 text-xs font-semibold text-muted hover:bg-surface-muted"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-full bg-accent px-5 py-1.5 text-xs font-semibold text-on-accent"
                >
                  Confirm
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
