"use client";

import { useMemo, useState } from "react";
import { signedMoney, type Currency, type CurrencySummary } from "@/lib/expensesClient";
import { Segmented } from "@/components/ui/Segmented";
import { Activity, TrendingDown, TrendingUp, Wallet } from "@/components/icons/lucide";

type ForecastHorizon = "30D" | "60D" | "90D";

export function CashFlowForecastCard({
  currency,
  summary,
}: {
  currency: Currency;
  summary: CurrencySummary;
}) {
  const [horizon, setHorizon] = useState<ForecastHorizon>("60D");
  const [hoveredDay, setHoveredDay] = useState<{ day: number; balance: number } | null>(null);

  const horizonDays = horizon === "30D" ? 30 : horizon === "60D" ? 60 : 90;

  // Starting balance across active accounts
  const startingBalance = useMemo(() => {
    return summary.accounts
      .filter((a) => !a.archived)
      .reduce((sum, a) => sum + a.balance, 0);
  }, [summary.accounts]);

  // Average monthly income across trend history
  const avgMonthlyIncome = useMemo(() => {
    if (summary.trend.length === 0) return summary.totals.income || 0;
    const total = summary.trend.reduce((sum, t) => sum + t.income, 0);
    return total / summary.trend.length;
  }, [summary.trend, summary.totals.income]);

  // Rolling monthly burn rate (average monthly spend)
  const avgMonthlyExpense = summary.average.average || summary.totals.expense || 0;

  // Daily net cash flow rate
  const netDailyBurnOrGain = (avgMonthlyIncome - avgMonthlyExpense) / 30.4;
  const netMonthly = avgMonthlyIncome - avgMonthlyExpense;

  // Generate projection points for each 5 days up to horizonDays
  const forecastPoints = useMemo(() => {
    const pts: { day: number; balance: number }[] = [];
    const step = horizon === "30D" ? 2 : horizon === "60D" ? 5 : 7;
    for (let d = 0; d <= horizonDays; d += step) {
      pts.push({
        day: d,
        balance: Math.round(startingBalance + d * netDailyBurnOrGain),
      });
    }
    // Ensure final day is included
    if (pts[pts.length - 1]?.day !== horizonDays) {
      pts.push({
        day: horizonDays,
        balance: Math.round(startingBalance + horizonDays * netDailyBurnOrGain),
      });
    }
    return pts;
  }, [startingBalance, netDailyBurnOrGain, horizonDays, horizon]);

  const endBalance = startingBalance + horizonDays * netDailyBurnOrGain;
  const isPositive = netMonthly >= 0;

  // SVG coordinates calculation
  const allBalances = forecastPoints.map((p) => p.balance);
  const minBal = Math.min(...allBalances, startingBalance);
  const maxBal = Math.max(...allBalances, startingBalance);
  const padding = Math.max(500, (maxBal - minBal) * 0.15);
  const lo = minBal - padding;
  const hi = maxBal + padding;

  const getX = (day: number) => (day / horizonDays) * 100;
  const getY = (val: number) => 15 + ((hi - val) / Math.max(1, hi - lo)) * 70;

  const polylinePts = forecastPoints.map((p) => `${getX(p.day)},${getY(p.balance)}`).join(" ");

  return (
    <div className="flex flex-col gap-4 rounded-card border border-surface-muted bg-surface p-5 shadow-card sm:p-6">
      {/* Top Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="grid h-7 w-7 place-items-center rounded-full bg-container text-on-container">
              <Activity size={15} />
            </span>
            <h2 className="text-base font-bold text-fg sm:text-lg">
              Cash Flow Forecast ({currency})
            </h2>
          </div>
          <p className="mt-0.5 text-xs text-muted">
            Predictive balance trajectory combining recurring subscriptions, predictable income &amp; rolling burn rates
          </p>
        </div>

        <Segmented<ForecastHorizon>
          label="Forecast period"
          value={horizon}
          onChange={setHorizon}
          options={[
            { value: "30D", label: "30 Days" },
            { value: "60D", label: "60 Days" },
            { value: "90D", label: "90 Days" },
          ]}
        />
      </div>

      {/* Summary Forecast Metric Pills */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {/* Metric 1: Current Balance */}
        <div className="flex flex-col rounded-2xl bg-surface-muted p-3">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-muted">
            <Wallet size={13} />
            <span>Current Balance</span>
          </div>
          <p className="mt-1 text-lg font-extrabold text-fg sm:text-xl">
            {signedMoney(startingBalance, currency)}
          </p>
        </div>

        {/* Metric 2: Net Monthly Flow */}
        <div className="flex flex-col rounded-2xl bg-container/60 p-3">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-muted">
            {isPositive ? (
              <TrendingUp size={13} className="text-income" />
            ) : (
              <TrendingDown size={13} className="text-expense" />
            )}
            <span>Net Monthly Flow</span>
          </div>
          <p className="mt-1 text-lg font-extrabold text-fg sm:text-xl">
            {isPositive ? "+" : ""}
            {signedMoney(netMonthly, currency)}
          </p>
        </div>

        {/* Metric 3: Projected Ending Balance */}
        <div className="flex flex-col rounded-2xl bg-surface-muted p-3">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-muted">
            <Activity size={13} />
            <span>{horizon} Projected</span>
          </div>
          <p className="mt-1 text-lg font-extrabold text-fg sm:text-xl">
            {signedMoney(endBalance, currency)}
          </p>
        </div>

        {/* Metric 4: Projected Net Change */}
        <div className="flex flex-col rounded-2xl bg-container/60 p-3">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-muted">
            <span>Expected Delta</span>
          </div>
          <div className="mt-1 flex items-baseline gap-1.5">
            <p className="text-lg font-extrabold text-fg sm:text-xl">
              {endBalance - startingBalance >= 0 ? "+" : ""}
              {signedMoney(endBalance - startingBalance, currency)}
            </p>
          </div>
        </div>
      </div>

      {/* Forecast Line Chart */}
      <div dir="ltr" className="relative mt-2 flex flex-col"> {/* a chart keeps its left-to-right time axis in RTL */}
        {/* Hover detail pill */}
        <div className="h-6 text-end">
          {hoveredDay ? (
            <span className="inline-flex items-center gap-2 rounded-full bg-container px-3 py-0.5 text-xs font-bold text-on-container animate-in fade-in">
              <span>Day +{hoveredDay.day}:</span>
              <span>Projected {signedMoney(hoveredDay.balance, currency)}</span>
            </span>
          ) : (
            <span className="text-[11px] text-muted">
              Hover timeline points for daily projected balances
            </span>
          )}
        </div>

        <div className="relative h-44 w-full" aria-label="Cash flow projection curve" role="img">
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            className="absolute inset-0 h-full w-full"
            aria-hidden
          >
            <defs>
              <linearGradient id="cashFlowGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.22" />
                <stop offset="100%" stopColor="var(--accent)" stopOpacity="0.0" />
              </linearGradient>
            </defs>

            {/* Gradient Area under curve */}
            {forecastPoints.length > 1 && (
              <polygon
                points={`0,100 ${polylinePts} 100,100`}
                fill="url(#cashFlowGrad)"
              />
            )}

            {/* Trajectory Polyline */}
            {forecastPoints.length > 1 && (
              <polyline
                points={polylinePts}
                fill="none"
                stroke="var(--accent)"
                strokeWidth="2.5"
                vectorEffect="non-scaling-stroke"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}
          </svg>

          {/* Interactive Dots */}
          {forecastPoints.map((pt) => {
            const isHovered = hoveredDay?.day === pt.day;
            return (
              <button
                key={pt.day}
                type="button"
                onMouseEnter={() => setHoveredDay(pt)}
                onMouseLeave={() => setHoveredDay(null)}
                onClick={() => setHoveredDay(pt)}
                className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full p-2 focus:outline-none"
                style={{ left: `${getX(pt.day)}%`, top: `${getY(pt.balance)}%` }}
                aria-label={`Day ${pt.day}: ${signedMoney(pt.balance, currency)}`}
              >
                <span
                  className={`block rounded-full transition-transform ${
                    isHovered
                      ? "h-3.5 w-3.5 bg-accent ring-4 ring-container scale-125"
                      : "h-2 w-2 bg-surface border-2 border-accent shadow-sm"
                  }`}
                />
              </button>
            );
          })}
        </div>

        {/* Axis Labels */}
        <div className="mt-2 flex items-center justify-between border-t border-line pt-2 text-[11px] font-semibold text-muted">
          <span>Today ({signedMoney(startingBalance, currency)})</span>
          <span className="text-center font-mono text-[10px]">
            {netDailyBurnOrGain >= 0 ? "+" : ""}
            {signedMoney(netDailyBurnOrGain, currency)} / day avg
          </span>
          <span>+{horizonDays} Days ({signedMoney(endBalance, currency)})</span>
        </div>
      </div>
    </div>
  );
}

