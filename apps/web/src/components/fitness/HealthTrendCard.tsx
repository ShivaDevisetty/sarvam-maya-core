"use client";

import { useMemo, useState } from "react";
import { AppIcon } from "@/components/icons/AppIcon";
import { Activity, Calendar, Scale, TrendingDown, TrendingUp } from "@/components/icons/lucide";
import { Segmented } from "@/components/ui/Segmented";
import { CountUp } from "@/components/ui/CountUp";
import { daysBetween, addDays } from "@/lib/taskDates";
import { dateLocale } from "@/lib/displayState";
import { bandPosition, movingAverage, reachDay, TREND_METRICS, trendLine, type Band, type TrendMetric, type TrendPoint } from "@/lib/fitnessTrend";

type TrendRange = "30D" | "90D" | "1Y";
const RANGE_DAYS_MAP: Record<TrendRange, number> = {
  "30D": 30,
  "90D": 90,
  "1Y": 365,
};
const MAX_PROJECTION_DAYS = 30;

const niceDate = (d: string) =>
  new Date(`${d}T00:00:00Z`).toLocaleDateString(dateLocale(), {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
const one = (n: number) => Number(n.toFixed(1));

export interface HealthTrendCardProps {
  series: Record<TrendMetric, TrendPoint[]>;
  goals: Partial<Record<TrendMetric, Band>>;
  totalLogs: number;
  today: string;
  onSetTarget: (metric: TrendMetric) => void;
}

export function HealthTrendCard({ series, goals, totalLogs, today, onSetTarget }: HealthTrendCardProps) {
  const [range, setRange] = useState<TrendRange>("90D");
  const [metric, setMetric] = useState<TrendMetric>("weight");
  const [hoveredPoint, setHoveredPoint] = useState<{ day: string; value: number; ma7: number } | null>(null);

  const { label, unit, standardBand } = TREND_METRICS[metric];
  const band = goals[metric] ?? standardBand ?? null;
  const fromDay = addDays(today, -RANGE_DAYS_MAP[range]);

  // Sorted chronologically
  const sorted = useMemo(() => [...series[metric]].sort((a, b) => a.day.localeCompare(b.day)), [series, metric]);
  const latest = sorted[sorted.length - 1] ?? null;

  // Points in the active time window, each with its 7-day moving average
  const pointsWithMa = useMemo(
    () => sorted.filter((p) => p.day >= fromDay && p.day <= today).map((p) => ({ ...p, ma7: one(movingAverage(sorted, p.day) ?? p.value) })),
    [sorted, fromDay, today]
  );

  // 7-day change
  const sevenDayChange = useMemo(() => {
    if (!latest) return null;
    const sevenDaysAgo = addDays(latest.day, -7);
    const prior = [...sorted].reverse().find((p) => p.day <= sevenDaysAgo);
    return prior ? one(latest.value - prior.value) : null;
  }, [sorted, latest]);

  // Projection: a third of the window ahead of today, at most a month
  const line = useMemo(() => trendLine(sorted, today), [sorted, today]);
  const projectionDays = Math.min(MAX_PROJECTION_DAYS, Math.round(RANGE_DAYS_MAP[range] / 3));
  const endDay = line ? addDays(today, projectionDays) : today;

  // Chart coordinates calculation
  const span = Math.max(1, daysBetween(fromDay, endDay));
  const getX = (d: string) => Math.min(100, Math.max(0, (daysBetween(fromDay, d) / span) * 100));

  const shown = [
    ...pointsWithMa.flatMap((p) => [p.value, p.ma7]),
    ...(line ? [line.at(today), line.at(endDay)] : []),
    ...(band ? [band.low, band.high] : []),
  ];
  const lo = shown.length ? Math.floor(Math.min(...shown) - 0.5) : 0;
  const hi = shown.length ? Math.ceil(Math.max(...shown) + 0.5) : 1;
  const getY = (v: number) => 12 + ((hi - v) / Math.max(1, hi - lo)) * 74;

  const rawPts = pointsWithMa.map((p) => `${getX(p.day)},${getY(p.value)}`).join(" ");
  const maPts = pointsWithMa.map((p) => `${getX(p.day)},${getY(p.ma7)}`).join(" ");

  const position = band && latest ? bandPosition(latest.value, band) : null;
  const reach = band && latest && line ? reachDay(line.slope, latest.value, band, today) : null;
  const trendNote = (() => {
    if (!latest) return `No ${label.toLowerCase()} logged yet.`;
    if (!band) return "Set a target band to see where this trend is heading.";
    const owner = goals[metric] ? "your target band" : "the usual range";
    if (position === "within") return `Within ${owner}.`;
    const gap = one(position === "above" ? latest.value - band.high : band.low - latest.value);
    const heading = reach ? `On this trend you reach it around ${niceDate(reach)}.` : line ? "This trend isn't heading into it." : "Log a few more readings to see the trend.";
    return `${gap} ${unit} ${position} ${owner}. ${heading}`;
  })();

  return (
    <section className="flex flex-col gap-4 rounded-card bg-surface p-6 shadow-[var(--shadow)] sm:p-7">
      {/* Top Header & Range Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="grid h-7 w-7 place-items-center rounded-full bg-container text-on-container">
              <Activity size={15} />
            </span>
            <h2 className="text-base font-bold text-fg sm:text-lg">Trajectory &amp; Target Band</h2>
          </div>
          <p className="mt-0.5 text-xs text-muted">{trendNote}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Segmented<TrendMetric>
            label="Measure"
            value={metric}
            onChange={(next) => {
              setMetric(next);
              setHoveredPoint(null);
            }}
            options={[
              { value: "weight", label: "Weight" },
              { value: "body_fat", label: "Body fat" },
              { value: "resting_hr", label: "Heart rate" },
            ]}
          />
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
      </div>

      {/* Summary Metric Pills */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {/* Metric 1: Current value */}
        <div className="flex flex-col rounded-2xl bg-container/60 p-3">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-muted">
            <Scale size={13} />
            <span>Current</span>
          </div>
          <p className="mt-1 text-xl font-extrabold text-fg sm:text-2xl">
            {latest ? <CountUp value={latest.value} format={(v) => Number(v).toFixed(1)} /> : "—"}{" "}
            <small className="text-xs font-normal text-muted">{unit}</small>
          </p>
        </div>

        {/* Metric 2: 7-day change */}
        <div className="flex flex-col rounded-2xl bg-surface-muted p-3">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-muted">
            {sevenDayChange != null && sevenDayChange <= 0 ? <TrendingDown size={13} /> : <TrendingUp size={13} />}
            <span>7-Day Change</span>
          </div>
          <p className="mt-1 text-xl font-extrabold text-fg sm:text-2xl">
            {sevenDayChange != null ? `${sevenDayChange > 0 ? "+" : ""}${sevenDayChange}` : "—"}{" "}
            <small className="text-xs font-normal text-muted">{unit}</small>
          </p>
        </div>

        {/* Metric 3: Target band */}
        <button
          type="button"
          onClick={() => onSetTarget(metric)}
          className="hit flex flex-col rounded-2xl bg-container/60 p-3 text-left transition-opacity hover:opacity-80"
        >
          <span className="flex items-center gap-1.5 text-xs font-semibold text-muted">
            <AppIcon name="target" size={13} />
            <span>{goals[metric] ? "Target Band" : "Set a Target"}</span>
          </span>
          <span className="mt-1 text-xl font-extrabold text-fg sm:text-2xl">
            {band ? `${band.low}–${band.high}` : "—"} <small className="text-xs font-normal text-muted">{unit}</small>
          </span>
        </button>

        {/* Metric 4: Total Recorded Logs */}
        <div className="flex flex-col rounded-2xl bg-surface-muted p-3">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-muted">
            <Calendar size={13} />
            <span>Total Records</span>
          </div>
          <p className="mt-1 text-xl font-extrabold text-fg sm:text-2xl">
            <CountUp value={totalLogs} /> <small className="text-xs font-normal text-muted">logs</small>
          </p>
        </div>
      </div>

      {/* SVG Trend Chart */}
      <div className="relative mt-2 flex flex-col">
        {/* Hover details pill */}
        <div className="h-6 text-right">
          {hoveredPoint ? (
            <span className="inline-flex items-center gap-2 rounded-full bg-container px-3 py-0.5 text-xs font-bold text-on-container">
              <span>{niceDate(hoveredPoint.day)}:</span>
              <span>{hoveredPoint.value} {unit}</span>
              <span>7D Avg: {hoveredPoint.ma7} {unit}</span>
            </span>
          ) : (
            <span className="text-[11px] text-muted">Hover or tap a reading for its 7-day average</span>
          )}
        </div>

        {pointsWithMa.length === 0 ? (
          <div className="flex h-44 w-full items-center justify-center rounded-2xl bg-surface-muted text-sm text-muted">
            No {label.toLowerCase()} recorded in the last {range}.
          </div>
        ) : (
          <div className="relative h-44 w-full" aria-label={`${label} trend over ${range}. ${trendNote}`} role="img">
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full" aria-hidden>
              <defs>
                <linearGradient id="healthMaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.18" />
                  <stop offset="100%" stopColor="var(--accent)" stopOpacity="0.0" />
                </linearGradient>
              </defs>

              {/* Target band */}
              {band && <rect x="0" width="100" y={getY(band.high)} height={Math.max(0.5, getY(band.low) - getY(band.high))} fill="var(--income)" fillOpacity="0.14" />}

              {/* Today, when the chart runs on into the projection */}
              {line && <line x1={getX(today)} x2={getX(today)} y1="0" y2="100" stroke="var(--line)" strokeWidth="1" vectorEffect="non-scaling-stroke" />}

              {/* Area under 7-day moving average curve */}
              {pointsWithMa.length > 1 && (
                <polygon
                  points={`${getX(pointsWithMa[0].day)},100 ${maPts} ${getX(pointsWithMa[pointsWithMa.length - 1].day)},100`}
                  fill="url(#healthMaGrad)"
                />
              )}

              {/* Raw readings dashed guide */}
              {pointsWithMa.length > 1 && (
                <polyline points={rawPts} fill="none" stroke="var(--muted)" strokeWidth="1.2" strokeDasharray="2,2" vectorEffect="non-scaling-stroke" />
              )}

              {/* 7-day moving average solid line */}
              {pointsWithMa.length > 1 && (
                <polyline points={maPts} fill="none" stroke="var(--accent)" strokeWidth="2.5" vectorEffect="non-scaling-stroke" strokeLinecap="round" strokeLinejoin="round" />
              )}

              {/* Projection */}
              {line && (
                <line
                  x1={getX(today)}
                  y1={getY(line.at(today))}
                  x2={getX(endDay)}
                  y2={getY(line.at(endDay))}
                  stroke="var(--accent)"
                  strokeWidth="2"
                  strokeDasharray="5,4"
                  strokeOpacity="0.7"
                  vectorEffect="non-scaling-stroke"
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
                  style={{ left: `${getX(pt.day)}%`, top: `${getY(pt.value)}%` }}
                  aria-label={`${niceDate(pt.day)}: ${pt.value} ${unit}`}
                >
                  <span
                    className={`block rounded-full transition-transform ${
                      isHovered ? "h-3.5 w-3.5 bg-accent ring-4 ring-container scale-125" : "h-2 w-2 bg-surface border-2 border-accent shadow-sm"
                    }`}
                  />
                </button>
              );
            })}
          </div>
        )}

        {/* Legend & Axis Labels */}
        <div className="mt-2 flex items-center justify-between gap-3 border-t border-line pt-2 text-[11px] font-semibold text-muted">
          <span>{niceDate(fromDay)}</span>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <span className="flex items-center gap-1">
              <span className="h-1.5 w-3 rounded-full bg-accent" />
              <span>7D Moving Avg</span>
            </span>
            <span className="flex items-center gap-1">
              <span className="h-2 w-2 rounded-full border border-muted bg-surface" />
              <span>Daily Reading</span>
            </span>
            {line && (
              <span className="flex items-center gap-1">
                <span className="w-3 border-t-2 border-dashed border-accent" />
                <span>Projection</span>
              </span>
            )}
            {band && (
              <span className="flex items-center gap-1">
                <span className="h-2 w-3 rounded-sm bg-income/20" />
                <span>{goals[metric] ? "Target Band" : "Usual Range"}</span>
              </span>
            )}
          </div>
          <span>{niceDate(endDay)}</span>
        </div>
      </div>
    </section>
  );
}
