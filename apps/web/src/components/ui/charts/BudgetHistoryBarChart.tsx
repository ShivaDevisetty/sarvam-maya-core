"use client";

import { useState } from "react";
import { formatAmount } from "@/lib/display";
import { useDisplay } from "@/components/DisplayProvider";

export interface PeriodBudgetBar {
  period: string; // e.g. "May", "Jun", "Jul" or "Week 1"
  spent: number;
  budget?: number;
  income?: number;
}

export interface BudgetHistoryBarChartProps {
  data: PeriodBudgetBar[];
  currencySymbol?: string;
  currencyCode?: string;
  averageSpent?: number;
  height?: number;
  className?: string;
}

export function BudgetHistoryBarChart({
  data,
  currencySymbol = "$",
  currencyCode = "USD",
  averageSpent,
  height = 160,
  className = "",
}: BudgetHistoryBarChartProps) {
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);
  const display = useDisplay();

  if (!data || data.length === 0) {
    return (
      <div className={`flex items-center justify-center rounded-2xl border border-line bg-surface-muted/40 p-8 text-xs text-muted ${className}`}>
        No budget history recorded
      </div>
    );
  }

  const maxVal = Math.max(
    1,
    averageSpent ?? 0,
    ...data.flatMap((d) => [d.spent, d.budget ?? 0, d.income ?? 0])
  );

  const avg = averageSpent ?? data.reduce((acc, d) => acc + d.spent, 0) / data.length;

  return (
    <div className={`relative flex flex-col gap-2 ${className}`}>
      {/* Bars container */}
      <div className="relative flex items-end justify-between gap-2 overflow-x-auto pt-6" style={{ height }}>
        {/* Average line */}
        {avg > 0 && (
          <div
            className="pointer-events-none absolute left-0 right-0 z-0 border-b border-dashed border-accent/40"
            style={{ bottom: `${(avg / maxVal) * 100}%` }}
          >
            <span className="absolute -top-4 right-0 rounded bg-surface px-1 text-[9px] font-medium text-accent">
              Avg: {formatAmount(avg, currencySymbol, display, { currency: currencyCode, short: true })}
            </span>
          </div>
        )}

        {data.map((item, idx) => {
          const spentPct = Math.min(100, (item.spent / maxVal) * 100);
          const isOver = item.budget !== undefined && item.spent > item.budget;
          const isHovered = hoverIndex === idx;

          return (
            <div
              key={item.period}
              className="relative flex min-w-[36px] flex-1 flex-col items-center gap-1.5 cursor-pointer"
              onMouseEnter={() => setHoverIndex(idx)}
              onMouseLeave={() => setHoverIndex(null)}
            >
              {/* Tooltip */}
              {isHovered && (
                <div className="absolute -top-7 z-20 whitespace-nowrap rounded-lg border border-line bg-surface px-2 py-0.5 text-[10px] font-semibold text-fg shadow-md">
                  {formatAmount(item.spent, currencySymbol, display, { currency: currencyCode })}
                  {item.budget !== undefined && (
                    <span className="text-muted ml-1">
                      / {formatAmount(item.budget, currencySymbol, display, { currency: currencyCode, short: true })}
                    </span>
                  )}
                </div>
              )}

              {/* Bar */}
              <div className="relative flex h-full w-full items-end justify-center">
                {/* Budget limit backdrop if specified */}
                {item.budget !== undefined && (
                  <div
                    className="absolute w-5 rounded-t-lg bg-surface-muted border-t-2 border-dashed border-muted/50"
                    style={{ height: `${Math.min(100, (item.budget / maxVal) * 100)}%` }}
                  />
                )}
                <div
                  className={`relative z-10 w-4 rounded-t-md transition-all duration-300 ${
                    isOver ? "bg-expense" : "bg-accent"
                  } ${isHovered ? "opacity-100 ring-2 ring-accent" : "opacity-85"}`}
                  style={{ height: `${Math.max(4, spentPct)}%` }}
                />
              </div>

              {/* Period label */}
              <span className={`text-[10px] font-medium ${isHovered ? "text-fg font-bold" : "text-muted"}`}>
                {item.period}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
