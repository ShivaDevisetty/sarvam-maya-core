"use client";

import { useMemo, useState } from "react";
import { Scale, ScanLine, TrendingDown, TrendingUp, Activity, Calendar } from "@/components/icons/lucide";
import { Segmented } from "@/components/ui/Segmented";
import { CountUp } from "@/components/ui/CountUp";
import { daysBetween, addDays } from "@/lib/taskDates";
import { dateLocale } from "@/lib/displayState";
import type { WeighIn } from "@/lib/fitnessLog";

type TrendRange = "30D" | "90D" | "1Y";
const RANGE_DAYS_MAP: Record<TrendRange, number> = {
  "30D": 30,
  "90D": 90,
  "1Y": 365,
};

const niceDate = (d: string) =>
  new Date(`${d}T00:00:00Z`).toLocaleDateString(dateLocale(), {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });

export interface HealthTrendCardProps {
  weighIns: WeighIn[];
  dexaScans?: { scanDate: string; bodyFatPct: number | null }[];
  totalLogs: number;
  today: string;
}

export function HealthTrendCard({
  weighIns,
  dexaScans = [],
  totalLogs,
  today,
}: HealthTrendCardProps) {
  const [range, setRange] = useState<TrendRange>("90D");
  const [hoveredPoint, setHoveredPoint] = useState<{
    day: string;
    kg: number;
    ma7: number;
    fatPct?: number | null;
  } | null>(null);

  const daysBack = RANGE_DAYS_MAP[range];
  const fromDay = today ? addDays(today, -daysBack) : "";

  // Sort trusted weigh-ins chronologically
  const sortedWeighIns = useMemo(() => {
    return [...weighIns].sort((a, b) => a.day.localeCompare(b.day));
  }, [weighIns]);

  const latest = sortedWeighIns[sortedWeighIns.length - 1] ?? null;

  // Filter weigh-ins in active time window
  const windowPoints = useMemo(() => {
    if (!fromDay) return sortedWeighIns;
    return sortedWeighIns.filter((w) => w.day >= fromDay && w.day <= today);
  }, [sortedWeighIns, fromDay, today]);

  // Compute 7-day moving average for each point
  const pointsWithMa = useMemo(() => {
    return windowPoints.map((pt) => {
      const windowStart = addDays(pt.day, -6);
      const surrounding = sortedWeighIns.filter(
        (w) => w.day >= windowStart && w.day <= pt.day
      );
      const avg =
        surrounding.length > 0
          ? surrounding.reduce((sum, w) => sum + w.kg, 0) / surrounding.length
          : pt.kg;
      return {
        ...pt,
        ma7: Number(avg.toFixed(2)),
      };
    });
  }, [windowPoints, sortedWeighIns]);

  // 7-day trend delta
  const sevenDayTrend = useMemo(() => {
    if (sortedWeighIns.length < 2) return null;
    const latestPt = sortedWeighIns[sortedWeighIns.length - 1];
    const sevenDaysAgo = addDays(latestPt.day, -7);
    const prior = [...sortedWeighIns]
      .reverse()
      .find((w) => w.day <= sevenDaysAgo);
    if (!prior) return null;
    return Number((latestPt.kg - prior.kg).toFixed(1));
  }, [sortedWeighIns]);

  // Body fat history & latest delta
  const bodyFatHistory = useMemo(() => {
    const list: { day: string; fatPct: number }[] = [];
    for (const w of sortedWeighIns) {
      if (w.fatPct != null) {
        list.push({ day: w.day, fatPct: w.fatPct });
      }
    }
    for (const d of dexaScans) {
      if (d.bodyFatPct != null) {
        list.push({ day: d.scanDate.slice(0, 10), fatPct: d.bodyFatPct });
      }
    }
    return list.sort((a, b) => a.day.localeCompare(b.day));
  }, [sortedWeighIns, dexaScans]);

  const latestFat = bodyFatHistory[bodyFatHistory.length - 1] ?? null;
  const prevFat = bodyFatHistory[bodyFatHistory.length - 2] ?? null;
  const fatDelta =
    latestFat && prevFat
      ? Number((latestFat.fatPct - prevFat.fatPct).toFixed(1))
      : null;

  // Chart coordinates calculation
  const span = Math.max(1, daysBetween(fromDay || today, today));
  const getX = (d: string) =>
    Math.min(100, Math.max(0, (daysBetween(fromDay, d) / span) * 100));

  const allKg = pointsWithMa.flatMap((p) => [p.kg, p.ma7]);
  const minKg = allKg.length ? Math.min(...allKg) : 70;
  const maxKg = allKg.length ? Math.max(...allKg) : 85;
  const lo = Math.floor(minKg - 0.5);
  const hi = Math.ceil(maxKg + 0.5);
  const getY = (v: number) => 12 + ((hi - v) / Math.max(1, hi - lo)) * 74;

  const rawPts = pointsWithMa.map((p) => `${getX(p.day)},${getY(p.kg)}`).join(" ");
  const maPts = pointsWithMa.map((p) => `${getX(p.day)},${getY(p.ma7)}`).join(" ");

  return (
    <section className="flex flex-col gap-4 rounded-card bg-surface p-6 shadow-[var(--shadow)] sm:p-7">
      {/* Top Header & Range Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="grid h-7 w-7 place-items-center rounded-full bg-container text-on-container">
              <Activity size={15} />
            </span>
            <h2 className="text-base font-bold text-fg sm:text-lg">Health Trend &amp; Moving Average</h2>
          </div>
          <p className="mt-0.5 text-xs text-muted">
            Daily weigh-in data points with smooth 7-day moving average trajectory
          </p>
        </div>

        <Segmented<TrendRange>
          label="Trend window"
          value={range}
          onChange={setRange}
          options={[
            { value: "30D", label: "30D" },
            { value: "90D", label: "90D" },
            { value: "1Y", label: "1Y" },
          ]}
        />
      </div>

      {/* Summary Metric Pills */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {/* Metric 1: Current Weight */}
        <div className="flex flex-col rounded-2xl bg-container/60 p-3">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-muted">
            <Scale size={13} />
            <span>Current Weight</span>
          </div>
          <p className="mt-1 text-xl font-extrabold text-fg sm:text-2xl">
            {latest ? <CountUp value={latest.kg} format={(v) => Number(v).toFixed(1)} /> : "—"}{" "}
            <small className="text-xs font-normal text-muted">kg</small>
          </p>
        </div>

        {/* Metric 2: 7-Day Trend */}
        <div className="flex flex-col rounded-2xl bg-surface-muted p-3">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-muted">
            {sevenDayTrend != null && sevenDayTrend <= 0 ? (
              <TrendingDown size={13} className="text-income" />
            ) : (
              <TrendingUp size={13} className="text-expense" />
            )}
            <span>7-Day Trend</span>
          </div>
          <div className="mt-1 flex items-baseline gap-1.5">
            <p className="text-xl font-extrabold text-fg sm:text-2xl">
              {sevenDayTrend != null ? `${sevenDayTrend > 0 ? "+" : ""}${sevenDayTrend}` : "0.0"}{" "}
              <small className="text-xs font-normal text-muted">kg</small>
            </p>
            {sevenDayTrend != null && (
              <span
                className={`rounded-full px-1.5 py-0.2 text-[10px] font-bold ${
                  sevenDayTrend <= 0 ? "bg-income/10 text-income" : "bg-expense/10 text-expense"
                }`}
              >
                {sevenDayTrend <= 0 ? "deficit" : "gain"}
              </span>
            )}
          </div>
        </div>

        {/* Metric 3: Body Fat % */}
        <div className="flex flex-col rounded-2xl bg-container/60 p-3">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-muted">
            <ScanLine size={13} />
            <span>Body Fat</span>
          </div>
          <div className="mt-1 flex items-baseline gap-1.5">
            <p className="text-xl font-extrabold text-fg sm:text-2xl">
              {latestFat ? <CountUp value={latestFat.fatPct} format={(v) => Number(v).toFixed(1)} /> : "—"}{" "}
              <small className="text-xs font-normal text-muted">%</small>
            </p>
            {fatDelta != null && (
              <span
                className={`rounded-full px-1.5 py-0.2 text-[10px] font-bold ${
                  fatDelta <= 0 ? "bg-income/10 text-income" : "bg-expense/10 text-expense"
                }`}
              >
                {fatDelta <= 0 ? "▼" : "▲"} {Math.abs(fatDelta)}%
              </span>
            )}
          </div>
        </div>

        {/* Metric 4: Total Recorded Logs */}
        <div className="flex flex-col rounded-2xl bg-surface-muted p-3">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-muted">
            <Calendar size={13} />
            <span>Total Records</span>
          </div>
          <p className="mt-1 text-xl font-extrabold text-fg sm:text-2xl">
            <CountUp value={totalLogs} />{" "}
            <small className="text-xs font-normal text-muted">logs</small>
          </p>
        </div>
      </div>

      {/* SVG Trend Chart */}
      <div className="relative mt-2 flex flex-col">
        {/* Hover details pill */}
        <div className="h-6 text-right">
          {hoveredPoint ? (
            <span className="inline-flex items-center gap-2 rounded-full bg-container px-3 py-0.5 text-xs font-bold text-on-container animate-in fade-in">
              <span>{niceDate(hoveredPoint.day)}:</span>
              <span>Weight: {hoveredPoint.kg} kg</span>
              <span className="text-accent">7D Avg: {hoveredPoint.ma7} kg</span>
              {hoveredPoint.fatPct != null && <span>· {hoveredPoint.fatPct}% fat</span>}
            </span>
          ) : (
            <span className="text-[11px] text-muted">
              Hover data point for 7-day average breakdown
            </span>
          )}
        </div>

        {pointsWithMa.length === 0 ? (
          <div className="flex h-44 w-full items-center justify-center rounded-2xl bg-surface-muted text-sm text-muted">
            No weigh-in data points recorded in the last {range}.
          </div>
        ) : (
          <div
            className="relative h-44 w-full"
            aria-label={`Weight trend over ${range}`}
            role="img"
          >
            <svg
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              className="absolute inset-0 h-full w-full"
              aria-hidden
            >
              <defs>
                <linearGradient id="healthMaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.18" />
                  <stop offset="100%" stopColor="var(--accent)" stopOpacity="0.0" />
                </linearGradient>
              </defs>

              {/* Area under 7-day moving average curve */}
              {pointsWithMa.length > 1 && (
                <polygon
                  points={`${getX(pointsWithMa[0].day)},100 ${maPts} ${getX(
                    pointsWithMa[pointsWithMa.length - 1].day
                  )},100`}
                  fill="url(#healthMaGrad)"
                />
              )}

              {/* Raw weigh-in dashed guide */}
              {pointsWithMa.length > 1 && (
                <polyline
                  points={rawPts}
                  fill="none"
                  stroke="var(--muted)"
                  strokeWidth="1.2"
                  strokeDasharray="2,2"
                  vectorEffect="non-scaling-stroke"
                />
              )}

              {/* 7-day moving average solid line */}
              {pointsWithMa.length > 1 && (
                <polyline
                  points={maPts}
                  fill="none"
                  stroke="var(--accent)"
                  strokeWidth="2.5"
                  vectorEffect="non-scaling-stroke"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}
            </svg>

            {/* Interactive Data Dots */}
            {pointsWithMa.map((pt) => {
              const isHovered = hoveredPoint?.day === pt.day;
              return (
                <button
                  key={pt.id}
                  type="button"
                  onMouseEnter={() => setHoveredPoint(pt)}
                  onMouseLeave={() => setHoveredPoint(null)}
                  onClick={() => setHoveredPoint(pt)}
                  className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full p-2 focus:outline-none"
                  style={{ left: `${getX(pt.day)}%`, top: `${getY(pt.kg)}%` }}
                  aria-label={`${niceDate(pt.day)}: ${pt.kg} kg`}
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
        )}

        {/* Legend & Axis Labels */}
        <div className="mt-2 flex items-center justify-between border-t border-line pt-2 text-[11px] font-semibold text-muted">
          <span>{fromDay ? niceDate(fromDay) : "Start"}</span>
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1">
              <span className="h-1.5 w-3 rounded-full bg-accent" />
              <span>7D Moving Avg</span>
            </span>
            <span className="flex items-center gap-1">
              <span className="h-2 w-2 rounded-full border border-muted bg-surface" />
              <span>Daily Weigh-in</span>
            </span>
          </div>
          <span>{today ? niceDate(today) : "Today"}</span>
        </div>
      </div>
    </section>
  );
}

