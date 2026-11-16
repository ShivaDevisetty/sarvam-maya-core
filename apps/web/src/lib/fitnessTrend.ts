// Fitness › trajectories: the 7-day average, a straight-line projection and where both sit against a target band.
// Plain logic with no framework imports (check: npm run check:fitness). Days are YYYY-MM-DD strings.
import { addDays, daysBetween } from "./taskDates";

export type TrendPoint = { id: string; day: string; value: number };
export type Band = { low: number; high: number };
export type TrendMetric = "weight" | "body_fat" | "resting_hr";

// The keys match FitnessGoal.metric. A resting pulse has a usual adult range to fall back on; weight and body fat
// depend on the person, so those bands come only from what they set.
export const TREND_METRICS: Record<TrendMetric, { label: string; unit: string; standardBand?: Band }> = {
  weight: { label: "Weight", unit: "kg" },
  body_fat: { label: "Body fat", unit: "%" },
  resting_hr: { label: "Resting heart rate", unit: "bpm", standardBand: { low: 60, high: 100 } },
};

const FIT_DAYS = 30; // the projection follows the last month, not the whole history
const MIN_POINTS = 3;
const MIN_SPREAD_DAYS = 7; // a few readings in one week say nothing about a trend
const MAX_REACH_DAYS = 365;

// The average of the readings in the 7 days ending on `day`.
export function movingAverage(points: TrendPoint[], day: string, days = 7) {
  const from = addDays(day, -(days - 1));
  const near = points.filter((p) => p.day >= from && p.day <= day);
  return near.length ? near.reduce((sum, p) => sum + p.value, 0) / near.length : null;
}

// Least-squares line through the last month of readings, or null when there's too little to go on.
export function trendLine(points: TrendPoint[], today: string) {
  const from = addDays(today, -FIT_DAYS);
  const recent = points.filter((p) => p.day >= from && p.day <= today);
  if (recent.length < MIN_POINTS) return null;
  const xs = recent.map((p) => daysBetween(today, p.day));
  if (Math.max(...xs) - Math.min(...xs) < MIN_SPREAD_DAYS) return null;
  const meanX = xs.reduce((a, b) => a + b, 0) / xs.length;
  const meanY = recent.reduce((sum, p) => sum + p.value, 0) / recent.length;
  const slope = xs.reduce((sum, x, i) => sum + (x - meanX) * (recent[i].value - meanY), 0) / xs.reduce((sum, x) => sum + (x - meanX) ** 2, 0);
  const atToday = meanY - slope * meanX;
  return { slope, at: (day: string) => atToday + slope * daysBetween(today, day) };
}

export const bandPosition = (value: number, band: Band) => (value < band.low ? "below" : value > band.high ? "above" : "within");

// The day the trend enters the band: null when it's already inside, moving away, or more than a year off.
export function reachDay(slope: number, value: number, band: Band, today: string) {
  const position = bandPosition(value, band);
  if (position === "within") return null;
  const gap = position === "above" ? value - band.high : band.low - value;
  const closing = position === "above" ? -slope : slope;
  if (closing <= 0) return null;
  const days = Math.ceil(gap / closing);
  return days <= MAX_REACH_DAYS ? addDays(today, days) : null;
}

// Home's target card: how far the latest reading is from the band's near edge, how much of the way from where it
// started (0 when it has drifted away), and the weekly pace that reaches the edge by `until` (a diet's last day).
export function targetPace(start: number, now: number, band: Band, today: string, until: string | null) {
  const position = bandPosition(now, band);
  if (position === "within") return { position, edge: now, gap: 0, pct: 1, weeks: null, perWeek: null };
  const edge = position === "above" ? band.high : band.low;
  const whole = Math.abs(start - edge);
  const moved = position === "above" ? start - now : now - start;
  const days = until ? daysBetween(today, until) : 0;
  const weeks = days > 0 ? days / 7 : null;
  const gap = Math.abs(now - edge);
  return { position, edge, gap, pct: whole > 0 ? Math.min(1, Math.max(0, moved / whole)) : 0, weeks, perWeek: weeks ? gap / weeks : null };
}

// A goal holds its band as targetValue and targetMax; either order reads the same.
export function goalBand(goal: { targetValue: number; targetMax: number | null }): Band {
  const other = goal.targetMax ?? goal.targetValue;
  return { low: Math.min(goal.targetValue, other), high: Math.max(goal.targetValue, other) };
}
