"use client";

import { useState } from "react";
import { gradientFor } from "@/lib/expenseIcons";
import { formatMoney, type Currency } from "@/lib/expensesClient";
import { percent } from "@/lib/displayState";
import { dateLocale } from "@/lib/displayState";

// Percent-used ring: violet under 85%, amber 85-100%, red over 100%. Animates its stroke on mount.
export function BudgetRing({ pct, size = 148 }: { pct: number; size?: number }) {
  const r = size / 2 - 11;
  const c = size / 2;
  const circumference = 2 * Math.PI * r;
  const clamped = Math.min(pct, 1);
  const color = pct > 1 ? "#d3403a" : pct > 0.85 ? "#b87709" : "var(--accent)";
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`${percent(pct)} of budget used`}>
      <circle cx={c} cy={c} r={r} fill="none" stroke="var(--surface-2)" strokeWidth={13} />
      <circle
        cx={c} cy={c} r={r} fill="none" stroke={color} strokeWidth={13} strokeLinecap="round"
        transform={`rotate(-90 ${c} ${c})`}
        strokeDasharray={`${(circumference * clamped).toFixed(1)} ${circumference.toFixed(1)}`}
        style={{ transition: "stroke-dasharray .8s cubic-bezier(.3,.7,.3,1)" }}
      />
      <text x={c} y={c - 3} textAnchor="middle" fontSize={26} fontWeight={600} fill="currentColor">{percent(pct)}</text>
      <text x={c} y={c + 15} textAnchor="middle" fontSize={11} fill="currentColor" opacity={0.55}>of budget</text>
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
          className="flex h-8 items-center gap-2 overflow-hidden whitespace-nowrap rounded-full px-3 text-xs font-semibold text-white shadow-[0_3px_10px_color-mix(in_oklab,var(--text)_14%,transparent)] transition-[width] duration-500"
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
    <svg viewBox={`0 0 ${w} ${h}`} className="h-36 w-full" role="img" aria-label={`Six month trend, spending solid, income dashed. ${rows.map((row) => `${row.month}: spent ${formatMoney(row.expense, currency)}, income ${formatMoney(row.income, currency)}`).join("; ")}`}>
      <path d={path("expense")} fill="none" stroke="var(--accent)" strokeWidth={2.5} />
      <path d={path("income")} fill="none" stroke="#10906a" strokeWidth={2.5} strokeDasharray="5 4" />
      {rows.map((row, i) => <text key={row.month} x={x(i)} y={h - 1} fontSize={9} textAnchor="middle" fill="currentColor" opacity={0.5}>{new Date(`${row.month}-01`).toLocaleDateString(dateLocale(), { month: "short" })}</text>)}
      <title>{rows.map((row) => `${row.month}: spent ${formatMoney(row.expense, currency)}, income ${formatMoney(row.income, currency)}`).join("; ")}</title>
    </svg>
  );
}

// Grouped income/expense bars for 6 months with an average line in Cashew style; a month above average is highlighted.
export function MonthlyBars({ rows, average, currency }: { rows: { month: string; income: number; expense: number }[]; average: number; currency: Currency }) {
  const [hoveredMonth, setHoveredMonth] = useState<string | null>(null);
  const max = Math.max(1, average, ...rows.flatMap((row) => [row.income, row.expense]));

  return (
    <div className="relative flex flex-col gap-2">
      {/* Bars container */}
      <div className="relative flex h-36 items-end justify-between gap-2 overflow-x-auto pt-6 pb-1 sm:gap-3">
        {/* Average line */}
        {average > 0 && (
          <div
            className="pointer-events-none absolute left-0 right-0 z-0 border-b border-dashed border-accent/40"
            style={{ bottom: `${(average / max) * 100}%` }}
          >
            <span className="absolute -top-3.5 right-0 rounded-full bg-container px-2 py-0.5 text-[10px] font-bold text-on-container">
              Avg: {formatMoney(average, currency)}
            </span>
          </div>
        )}

        {rows.map((row) => {
          const isAboveAvg = row.expense > average;
          const isHovered = hoveredMonth === row.month;

          return (
            <button
              type="button"
              key={row.month}
              aria-pressed={isHovered}
              aria-label={`${new Date(`${row.month}-01`).toLocaleDateString(dateLocale(), { month: "long" })}: earned ${formatMoney(row.income, currency)}, spent ${formatMoney(row.expense, currency)}`}
              className="relative flex h-full min-w-[40px] flex-1 flex-col items-center gap-1.5 sm:min-w-[56px]"
              // Hover is for a mouse; a tap (which also fires enter) selects and a second tap clears.
              onPointerEnter={(e) => e.pointerType === "mouse" && setHoveredMonth(row.month)}
              onPointerLeave={(e) => e.pointerType === "mouse" && setHoveredMonth(null)}
              onClick={(e) => e.nativeEvent instanceof PointerEvent && e.nativeEvent.pointerType === "mouse" ? undefined : setHoveredMonth((current) => (current === row.month ? null : row.month))}
            >
              {/* Floating Tooltip */}
              {isHovered && (
                <div className="absolute -top-10 z-20 whitespace-nowrap rounded-xl border border-line bg-surface px-2.5 py-1 text-[10px] font-semibold text-fg shadow-lg animate-in fade-in">
                  <div className="flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-income" />
                    <span>Income: {formatMoney(row.income, currency)}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className={`h-2 w-2 rounded-full ${isAboveAvg ? "bg-expense" : "bg-accent"}`} />
                    <span>Spent: {formatMoney(row.expense, currency)}</span>
                  </div>
                </div>
              )}

              {/* Bar track & fill */}
              <div className="relative flex h-full w-full items-end justify-center gap-1.5">
                {/* Income Bar */}
                <div
                  className="w-3.5 rounded-full bg-income/85"
                  style={{ height: `${Math.max(4, (row.income / max) * 100)}%` }}
                />
                {/* Expense Bar */}
                <div
                  className={`w-3.5 rounded-full transition-transform duration-200 ease-out ${
                    isAboveAvg ? "bg-expense shadow-sm" : "bg-accent"
                  } ${isHovered ? "ring-2 ring-accent scale-x-110" : ""}`}
                  style={{ height: `${Math.max(4, (row.expense / max) * 100)}%` }}
                />
              </div>

              {/* Month Label */}
              <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium transition-colors ${isHovered ? "bg-container font-bold text-on-container" : "text-muted"}`}>
                {new Date(`${row.month}-01`).toLocaleDateString(dateLocale(), { month: "short" })}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
