"use client";

import { useMemo, useState } from "react";
import { formatAmount } from "@/lib/display";
import { useDisplay } from "@/components/DisplayProvider";

export interface DaySpending {
  date: string; // YYYY-MM-DD
  amount: number;
}

export interface SpendingHeatMapProps {
  days: DaySpending[];
  currencySymbol?: string;
  currencyCode?: string;
  weeksToShow?: number;
  className?: string;
}

export function SpendingHeatMap({
  days,
  currencySymbol = "$",
  currencyCode = "USD",
  weeksToShow = 14,
  className = "",
}: SpendingHeatMapProps) {
  const [hovered, setHovered] = useState<{ date: string; amount: number } | null>(null);
  const display = useDisplay();

  const spendingMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const d of days) {
      map.set(d.date, (map.get(d.date) ?? 0) + d.amount);
    }
    return map;
  }, [days]);

  // Compute calendar grid: past weeksToShow weeks ending today
  const { weeks, maxSpent } = useMemo(() => {
    const today = new Date();
    const result: { date: string; dayOfWeek: number; amount: number }[][] = [];
    let max = 0;

    // Start on Sunday of weeksToShow weeks ago
    const start = new Date(today);
    start.setDate(today.getDate() - (weeksToShow * 7 - (6 - today.getDay())));

    let current = new Date(start);
    let currentWeek: { date: string; dayOfWeek: number; amount: number }[] = [];

    while (current <= today) {
      const dateStr = current.toISOString().slice(0, 10);
      const amount = spendingMap.get(dateStr) ?? 0;
      if (amount > max) max = amount;

      currentWeek.push({
        date: dateStr,
        dayOfWeek: current.getDay(),
        amount,
      });

      if (current.getDay() === 6) {
        result.push(currentWeek);
        currentWeek = [];
      }
      current.setDate(current.getDate() + 1);
    }

    if (currentWeek.length > 0) {
      result.push(currentWeek);
    }

    return { weeks: result, maxSpent: max || 1 };
  }, [spendingMap, weeksToShow]);

  const dayLabels = ["S", "M", "T", "W", "T", "F", "S"];

  return (
    <div className={`flex flex-col gap-2 ${className}`}>
      {hovered && (
        <div className="text-xs font-medium text-fg">
          <span className="font-semibold">
            {formatAmount(hovered.amount, currencySymbol, display, { currency: currencyCode })}
          </span>{" "}
          <span className="text-muted">on {hovered.date}</span>
        </div>
      )}

      <div className="flex gap-1.5 overflow-x-auto pb-2">
        {/* Day of week labels */}
        <div className="flex flex-col justify-between py-0.5 text-[9px] font-medium text-muted">
          {dayLabels.map((lbl, i) => (
            <span key={i} className="h-3 w-3 leading-3 text-center">
              {i % 2 === 1 ? lbl : ""}
            </span>
          ))}
        </div>

        {/* Weeks columns */}
        <div className="flex gap-1">
          {weeks.map((week, wIdx) => (
            <div key={wIdx} className="flex flex-col gap-1">
              {Array.from({ length: 7 }).map((_, dIdx) => {
                const day = week.find((d) => d.dayOfWeek === dIdx);
                if (!day) {
                  return <div key={dIdx} className="h-3 w-3 rounded-sm opacity-0" />;
                }

                // Opacity based on spent intensity
                const ratio = day.amount / maxSpent;
                let bg = "bg-surface-muted";
                if (day.amount > 0) {
                  if (ratio > 0.75) bg = "bg-accent";
                  else if (ratio > 0.45) bg = "bg-accent/70";
                  else if (ratio > 0.2) bg = "bg-accent/45";
                  else bg = "bg-accent/25";
                }

                return (
                  <div
                    key={dIdx}
                    onMouseEnter={() => setHovered({ date: day.date, amount: day.amount })}
                    onMouseLeave={() => setHovered(null)}
                    className={`h-3 w-3 cursor-pointer rounded-sm transition hover:ring-1 hover:ring-accent ${bg}`}
                    title={`${day.date}: ${formatAmount(day.amount, currencySymbol, display, { currency: currencyCode })}`}
                  />
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
