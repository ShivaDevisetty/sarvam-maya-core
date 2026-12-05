"use client";

import { formatMoney, type Currency } from "@/lib/expensesClient";
import type { BudgetDto } from "@/lib/expensesTypes";
import { dateLocale } from "@/lib/displayState";
import { budgetPace } from "@/lib/budgetPeriods";

// Sarvix's budget card (ADR 0019): a band tinted in the budget's category colour with what's left, then the period's
// bar with a "Today" mark at today's place in it, and how much can still be spent per day.
const at = (key: string) => new Date(`${key}T00:00:00`);

// actions: buttons beside the percentage (the Budgets tab's edit and remove); children: below, inside the card.
export function BudgetPaceCard({ budget, color, today, currency, actions, children }: { budget: BudgetDto; color: string; today: string; currency: Currency; actions?: React.ReactNode; children?: React.ReactNode }) {
  const p = { ...budgetPace(Number(budget.amount), budget.current, today), limit: Number(budget.amount) };
  const short = (key: string) => at(key).toLocaleDateString(dateLocale(), { day: "numeric", month: "short" });
  const fill = Math.min(100, Math.max(0, p.pct * 100));
  const over = p.left < 0;
  return (
    <article className="overflow-hidden rounded-card bg-surface shadow-card" style={{ "--cat": color } as React.CSSProperties}>
      <div className="cat-band flex items-start justify-between gap-3 px-5 pb-3 pt-4">
        <div className="min-w-0">
          <h3 className="truncate text-xl font-extrabold" title={budget.name}>{budget.name}</h3>
          <p className="text-sm tabular-nums">
            {over
              ? <><strong className="text-base text-expense">{formatMoney(-p.left, currency)}</strong> over {formatMoney(p.limit, currency)}</>
              : <><strong className="text-base">{formatMoney(p.left, currency)}</strong> left of {formatMoney(p.limit, currency)}</>}
          </p>
        </div>
        <span className="flex shrink-0 items-center gap-1">{actions}<span className="rounded-full bg-surface px-3 py-1 text-xs font-extrabold tabular-nums">{Math.round(p.pct * 100)}%</span></span>
      </div>
      <div className="px-5 pb-4 pt-7">
        <div className="flex items-center gap-3 text-xs text-muted">
          <span className="shrink-0">{short(budget.current.start)}</span>
          <div className="relative h-6 flex-1 rounded-full bg-surface-strong" role="progressbar" aria-label={`${budget.name}: ${Math.round(p.pct * 100)}% spent`} aria-valuenow={Math.round(p.pct * 100)} aria-valuemin={0} aria-valuemax={100}>
            <div className={`absolute inset-y-0 start-0 rounded-full ${over ? "bg-expense" : "cat-fill"}`} style={{ width: `${fill}%` }} />
            {p.today !== null && (
              <span aria-hidden className="absolute -bottom-1.5 -top-1.5 w-0.5 bg-fg" style={{ insetInlineStart: `${p.today * 100}%` }}>
                <span className="absolute -top-6 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-md bg-fg px-1.5 py-0.5 text-[10px] font-bold text-surface">Today</span>
              </span>
            )}
          </div>
          <span className="shrink-0">{short(budget.current.end)}</span>
        </div>
        <p className="mt-3 text-center text-xs text-muted tabular-nums">
          {over ? `${formatMoney(-p.left, currency)} over the limit`
            : p.daysLeft > 0 ? <>You can spend <strong className="text-fg">{formatMoney(p.perDay, currency)}/day</strong> for {p.daysLeft} more day{p.daysLeft === 1 ? "" : "s"}</>
            : today < budget.current.start ? `Starts ${short(budget.current.start)}` : "This period has ended"}
        </p>
        {children}
      </div>
    </article>
  );
}
