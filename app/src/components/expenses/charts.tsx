"use client";

import { gradientFor } from "@/lib/expenseIcons";
import { formatMoney, type Currency } from "@/lib/expensesClient";

// Percent-used ring: violet under 85%, amber 85-100%, red over 100%. Animates its stroke on mount.
export function BudgetRing({ pct, size = 148 }: { pct: number; size?: number }) {
  const r = size / 2 - 11;
  const c = size / 2;
  const circumference = 2 * Math.PI * r;
  const clamped = Math.min(pct, 1);
  const color = pct > 1 ? "#d3403a" : pct > 0.85 ? "#b87709" : "#6650e8";
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`${Math.round(pct * 100)}% of budget used`}>
      <circle cx={c} cy={c} r={r} fill="none" stroke="var(--surface-muted-color, #f1effa)" strokeWidth={13} />
      <circle
        cx={c} cy={c} r={r} fill="none" stroke={color} strokeWidth={13} strokeLinecap="round"
        transform={`rotate(-90 ${c} ${c})`}
        strokeDasharray={`${(circumference * clamped).toFixed(1)} ${circumference.toFixed(1)}`}
        style={{ transition: "stroke-dasharray .8s cubic-bezier(.3,.7,.3,1)" }}
      />
      <text x={c} y={c - 3} textAnchor="middle" fontSize={26} fontWeight={600} fill="currentColor">{Math.round(pct * 100)}%</text>
      <text x={c} y={c + 15} textAnchor="middle" fontSize={11} fill="currentColor" opacity={0.55}>of budget</text>
    </svg>
  );
}

// Donut of category spend, total in the middle. Falls back to a message when there is nothing to show.
export function CategoryDonut({ rows, total, currency, size = 168 }: { rows: { name: string; color: string; total: number }[]; total: number; currency: Currency; size?: number }) {
  if (total <= 0) return <p className="p-4 text-center text-sm text-gray-500">No spending yet this month</p>;
  const r = size / 2 - 15;
  const c = size / 2;
  const circumference = 2 * Math.PI * r;
  let offset = 0;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label="Spending by category">
      {rows.map((row) => {
        const len = circumference * (row.total / total);
        const dash = `${len.toFixed(2)} ${(circumference - len).toFixed(2)}`;
        const el = <circle key={row.name} cx={c} cy={c} r={r} fill="none" stroke={row.color} strokeWidth={21} strokeDasharray={dash} strokeDashoffset={-offset} transform={`rotate(-90 ${c} ${c})`} />;
        offset += len;
        return el;
      })}
      <text x={c} y={c - 2} textAnchor="middle" fontSize={16} fontWeight={600} fill="currentColor">{formatMoney(total, currency)}</text>
      <text x={c} y={c + 15} textAnchor="middle" fontSize={10} fill="currentColor" opacity={0.55}>total spent</text>
    </svg>
  );
}

// A gradient pill sized to its share of the group total, with the icon riding inside. Used for the
// category ranking on Overview and the breakdown on Reports.
export function GradientBar({ icon, color, label, value, pct, currency }: { icon: React.ReactNode; color: string; label: string; value: number; pct: number; currency: Currency }) {
  return (
    <div className="flex items-center gap-3 border-t border-surface-muted py-2.5 first:border-t-0">
      <div className="min-w-0 flex-1">
        <div
          className="flex h-8 items-center gap-2 overflow-hidden whitespace-nowrap rounded-full px-3 text-xs font-semibold text-white shadow-[0_3px_10px_rgba(23,20,46,0.14)] transition-[width] duration-500"
          style={{ background: gradientFor(color), width: `${Math.max(22, pct)}%`, minWidth: 74 }}
        >
          {icon}<span className="truncate">{label}</span>
        </div>
      </div>
      <span className="w-20 shrink-0 text-right text-sm font-semibold">{formatMoney(value, currency)}</span>
      <span className="w-10 shrink-0 text-right text-xs text-gray-500">{Math.round(pct)}%</span>
    </div>
  );
}

// Dual-line trend: spending solid, income dashed.
export function TrendChart({ rows, currency }: { rows: { month: string; income: number; expense: number }[]; currency: Currency }) {
  const max = Math.max(1, ...rows.flatMap((row) => [row.income, row.expense]));
  const w = 560, h = 140, pad = 8;
  const x = (i: number) => pad + (i / Math.max(1, rows.length - 1)) * (w - pad * 2);
  const y = (v: number) => h - pad - (v / max) * (h - pad * 2);
  const path = (key: "income" | "expense") => rows.map((row, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)},${y(row[key]).toFixed(1)}`).join(" ");
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="h-36 w-full" role="img" aria-label="Six month trend">
      <path d={path("expense")} fill="none" stroke="#6650e8" strokeWidth={2.5} />
      <path d={path("income")} fill="none" stroke="#10906a" strokeWidth={2.5} strokeDasharray="5 4" />
      {rows.map((row, i) => <text key={row.month} x={x(i)} y={h - 1} fontSize={9} textAnchor="middle" fill="currentColor" opacity={0.5}>{new Date(`${row.month}-01`).toLocaleDateString(undefined, { month: "short" })}</text>)}
      <title>{rows.map((row) => `${row.month}: spent ${formatMoney(row.expense, currency)}, income ${formatMoney(row.income, currency)}`).join("; ")}</title>
    </svg>
  );
}

// Grouped income/expense bars for 6 months with an average line; a month above the average is red.
export function MonthlyBars({ rows, average, currency }: { rows: { month: string; income: number; expense: number }[]; average: number; currency: Currency }) {
  const max = Math.max(1, average, ...rows.flatMap((row) => [row.income, row.expense]));
  return (
    <div className="flex items-end gap-3 overflow-x-auto pb-1">
      {rows.map((row) => (
        <div key={row.month} className="flex min-w-[64px] flex-1 flex-col items-center gap-1">
          <div className="flex h-28 w-full items-end justify-center gap-1">
            <div className="w-3 rounded-t bg-emerald-500/80" style={{ height: `${(row.income / max) * 100}%` }} title={`Income ${formatMoney(row.income, currency)}`} />
            <div className={`w-3 rounded-t ${row.expense > average ? "bg-red-500" : "bg-accent"}`} style={{ height: `${(row.expense / max) * 100}%` }} title={`Spent ${formatMoney(row.expense, currency)}`} />
          </div>
          <span className="text-[11px] text-gray-500">{new Date(`${row.month}-01`).toLocaleDateString(undefined, { month: "short" })}</span>
        </div>
      ))}
    </div>
  );
}
