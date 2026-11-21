"use client";

import { useMemo, useState } from "react";
import { formatMoney } from "@/lib/expensesClient";
import type { TransactionDto } from "@/lib/expensesTypes";
import { dateLocale } from "@/lib/displayState";
import { Segmented } from "@/components/ui/Segmented";
import { Amount } from "@/components/ui/Amount";
import { Chip } from "@/components/expenses/Chip";

// Sarvix's activity list (ADR 0019): All / Expense / Income, grouped under Today, Yesterday, a weekday for the last
// week, then the full date; a round category picture, what it was, and the amount with its arrow.
type Filter = "ALL" | "EXPENSE" | "INCOME";
const LIMIT = 40;

// Today, Yesterday, a weekday within the week, then the date (the year only when it isn't this one).
export function dayLabel(key: string, today: string) {
  const at = (k: string) => new Date(`${k}T00:00:00`);
  const diff = Math.round((at(today).getTime() - at(key).getTime()) / 86_400_000);
  if (diff === 0) return "Today";
  if (diff === 1) return "Yesterday";
  const date = at(key);
  if (diff > 1 && diff < 7) return date.toLocaleDateString(dateLocale(), { weekday: "long" });
  return date.toLocaleDateString(dateLocale(), { weekday: "long", day: "numeric", month: "short", ...(key.slice(0, 4) !== today.slice(0, 4) ? { year: "numeric" } : {}) });
}

export function ActivityFeed({ transactions, today, onShowAll }: { transactions: TransactionDto[]; today: string; onShowAll?: () => void }) {
  const [filter, setFilter] = useState<Filter>("ALL");
  const shown = useMemo(() => transactions.filter((t) => filter === "ALL" || t.type === filter).slice(0, LIMIT), [transactions, filter]);
  const groups = useMemo(() => {
    const byDay = new Map<string, TransactionDto[]>();
    for (const t of shown) byDay.set(t.date.slice(0, 10), [...(byDay.get(t.date.slice(0, 10)) ?? []), t]);
    return [...byDay.entries()].sort((a, b) => b[0].localeCompare(a[0]));
  }, [shown]);

  return (
    <section aria-label="Activity" className="flex flex-col gap-1 rounded-card bg-surface p-3 shadow-card">
      <Segmented<Filter> label="Show" value={filter} onChange={setFilter}
        options={[{ value: "ALL", label: "All", className: "flex-1" }, { value: "EXPENSE", label: "Expense", className: "flex-1" }, { value: "INCOME", label: "Income", className: "flex-1" }]} />
      {groups.length === 0 && <p className="p-6 text-center text-sm text-muted">Nothing this month yet.</p>}
      {groups.map(([day, rows]) => (
        <div key={day}>
          <h3 className="px-2 pb-1 pt-3 text-[13px] font-semibold text-muted">{dayLabel(day, today)}</h3>
          <ul>
            {rows.map((t) => {
              const look = t.type === "TRANSFER" ? t.toAccount ?? t.account : t.category ?? t.account;
              const sub = t.type === "TRANSFER"
                ? `${t.account?.name ?? "Account"} → ${t.toAccount?.name ?? "Account"}`
                : [t.merchant, t.category?.name].filter(Boolean).join(" · ");
              return (
                <li key={t.id} className="flex items-center gap-3 rounded-2xl px-2 py-1.5">
                  <Chip icon={look?.icon ?? "more-horizontal"} color={look?.color ?? "var(--muted)"} size={40} round />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold" title={t.description}>{t.description}</p>
                    {sub && <p className="truncate text-xs text-muted" title={sub}>{sub}</p>}
                  </div>
                  <Amount direction={t.type === "INCOME" ? "in" : t.type === "EXPENSE" ? "out" : null} className={t.type === "TRANSFER" ? "text-muted" : ""}>
                    {formatMoney(Number(t.amount), t.currency)}
                  </Amount>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
      {onShowAll && transactions.length > 0 && (
        <button type="button" onClick={onShowAll} className="mt-2 h-10 self-center rounded-full bg-surface-muted px-4 text-[13px] font-bold text-fg">All transactions</button>
      )}
    </section>
  );
}
