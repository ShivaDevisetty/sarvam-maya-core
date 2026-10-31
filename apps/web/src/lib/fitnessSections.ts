// Health > Fitness, built on the same config-driven engine as Banking (see bankingSections.ts): one config per
// section drives the form, the list and the server-side validation. Pure data and helpers only.
import { DEXA_NUMBER_FIELDS, DEXA_SIGNED_FIELDS } from "@/lib/dexaFields";
import type { Field, Option, Row, SectionConfig, Tile } from "@/lib/bankingSections";
import { dateLocale } from "./displayState";

export type FitnessKey = "workouts" | "body" | "daily" | "dexa" | "goals";

const opts = (pairs: [string, string][]): Option[] => pairs.map(([value, label]) => ({ value, label }));
const notes: Field = { key: "notes", label: "Notes", kind: "longtext" };
const num = (value: unknown) => (typeof value === "number" ? value : null);
const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;
const round1 = (value: number) => Math.round(value * 10) / 10;
const day = (row: Row, key = "date") => String(row[key] ?? "").slice(0, 10);

// YYYY-MM-DD in the browser's (or server's) local time, n days back.
export function daysAgo(n: number) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
export const since = (rows: Row[], days: number, key = "date") => { const from = daysAgo(days - 1); return rows.filter((r) => day(r, key) >= from); };
export const average = (rows: Row[], key: string) => { const values = rows.map((r) => num(r[key])).filter((v): v is number => v !== null); return values.length ? values.reduce((a, b) => a + b, 0) / values.length : null; };
export const newest = (rows: Row[], key: string, dateKey = "date") => [...rows].filter((r) => num(r[key]) !== null).sort((a, b) => day(b, dateKey).localeCompare(day(a, dateKey)))[0] ?? null;

export const WORKOUT_TYPES = opts([["push", "Push"], ["pull", "Pull"], ["legs", "Legs"], ["upper", "Upper"], ["lower", "Lower"], ["full_body", "Full body"], ["cardio", "Cardio"], ["hiit", "HIIT"], ["yoga", "Yoga / mobility"], ["sport", "Sport"], ["walk", "Walk"], ["other", "Other"]]);
export const INTENSITIES = opts([["easy", "Easy"], ["moderate", "Moderate"], ["hard", "Hard"]]);
export const typeLabel = (value: string) => WORKOUT_TYPES.find((o) => o.value === value)?.label ?? value;

// What each goal measures. "up" metrics count toward the target from zero; weight and body fat need a start.
export const GOAL_METRICS: Record<string, { label: string; unit: string; up: boolean }> = {
  weight: { label: "Body weight", unit: "kg", up: false },
  body_fat: { label: "Body fat", unit: "%", up: false },
  resting_hr: { label: "Resting heart rate", unit: "bpm", up: false },
  workouts_per_week: { label: "Workouts per week", unit: "/ week", up: true },
  steps: { label: "Daily steps", unit: "steps", up: true },
  protein: { label: "Daily protein", unit: "g", up: true },
  sleep: { label: "Sleep per night", unit: "h", up: true },
  custom: { label: "Custom", unit: "", up: true },
};

// 0..1, or null when there is nothing to measure yet. With a start value, progress is the share of the distance
// from start to target that has been covered (works for losing and gaining alike); without one, current / target.
export function goalProgress(start: number | null, current: number | null, target: number) {
  if (current === null) return null;
  if (start === null || start === target) return target === 0 ? (current === 0 ? 1 : 0) : Math.min(1, Math.max(0, current / target));
  return Math.min(1, Math.max(0, (current - start) / (target - start)));
}

export const HEALTH_DOC_TYPES: Option[] = opts([
  ["dexa_report", "DEXA report"], ["blood_test", "Blood test"], ["medical_report", "Medical report"], ["prescription", "Prescription"],
  ["progress_photo", "Progress photo"], ["training_plan", "Training plan"], ["diet_plan", "Diet plan"], ["other", "Other"],
]);

const dexaGroupFields: Field[] = DEXA_NUMBER_FIELDS.map((f) => ({
  key: f.key, label: f.unit ? `${f.label} (${f.unit})` : f.label, kind: "number", unit: f.unit || undefined,
  negative: DEXA_SIGNED_FIELDS.includes(f.key), int: f.key === "restingMetabolicRateKcal", max: f.key === "restingMetabolicRateKcal" ? 10000 : 1000,
}));

export const FITNESS_SECTIONS: { [K in FitnessKey]: SectionConfig<K> } = {
  workouts: {
    key: "workouts", label: "Workouts", singular: "workout",
    title: (r) => typeLabel(r.type), subtitle: (r) => [day(r), r.intensity && `${r.intensity} intensity`, r.distanceKm != null && `${r.distanceKm} km`, r.avgHeartRate != null && `${r.avgHeartRate} bpm`, r.caloriesBurned != null && `${r.caloriesBurned} kcal`].filter(Boolean).join(" · "),
    amountKey: "durationMin", amountLabel: "Duration", formatAmount: (r) => `${r.durationMin} min`,
    filterKey: "type", defaultDocType: "training_plan", layout: "rows", orderBy: { date: "desc" },
    fields: [
      { key: "date", label: "Date", kind: "date", required: true },
      { key: "type", label: "Workout", kind: "select", required: true, default: "push", options: WORKOUT_TYPES },
      { key: "durationMin", label: "Duration (min)", kind: "number", unit: "min", int: true, max: 1440, required: true, placeholder: "60" },
      { key: "intensity", label: "Intensity", kind: "select", required: true, default: "moderate", options: INTENSITIES },
      { key: "caloriesBurned", label: "Calories burned", kind: "number", unit: "kcal", int: true, max: 10000 },
      { key: "distanceKm", label: "Distance (km)", kind: "number", unit: "km", max: 1000 },
      { key: "avgHeartRate", label: "Average heart rate (bpm)", kind: "number", unit: "bpm", int: true, max: 250 },
      notes,
    ],
    summary: (rows) => {
      const week = since(rows, 7), month = since(rows, 30);
      const minutes = (list: Row[]) => list.reduce((t, r) => t + (num(r.durationMin) ?? 0), 0);
      const counts = new Map<string, number>();
      for (const r of month) counts.set(r.type, (counts.get(r.type) ?? 0) + 1);
      const top = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
      return [
        { label: "Last 7 days", value: plural(week.length, "workout"), sublabel: `${minutes(week)} active minutes` },
        { label: "Last 30 days", value: plural(month.length, "workout"), sublabel: `${minutes(month)} active minutes` },
        ...(top ? [{ label: "Most trained (30 days)", value: typeLabel(top[0]), sublabel: plural(top[1], "session") }] : []),
        { label: "All time", value: plural(rows.length, "workout") },
      ];
    },
  },

  body: {
    key: "body", label: "Body measurements", singular: "measurement",
    title: (r) => day(r), subtitle: (r) => [r.bodyFatPct != null && `${r.bodyFatPct}% body fat`, r.waistCm != null && `waist ${r.waistCm} cm`].filter(Boolean).join(" · "),
    amountKey: "weightKg", amountLabel: "Weight", formatAmount: (r) => (r.weightKg != null ? `${r.weightKg} kg` : "—"),
    defaultDocType: "progress_photo", layout: "cards", orderBy: { date: "desc" },
    fields: [
      { key: "date", label: "Date", kind: "date", required: true },
      { key: "weightKg", label: "Weight (kg)", kind: "number", unit: "kg", max: 400 },
      { key: "bodyFatPct", label: "Body fat (%)", kind: "number", unit: "%", max: 100 },
      { key: "waistCm", label: "Waist (cm)", kind: "number", unit: "cm", max: 300 },
      { key: "chestCm", label: "Chest (cm)", kind: "number", unit: "cm", max: 300 },
      { key: "hipsCm", label: "Hips (cm)", kind: "number", unit: "cm", max: 300 },
      { key: "armsCm", label: "Arms (cm)", kind: "number", unit: "cm", max: 150 },
      { key: "thighsCm", label: "Thighs (cm)", kind: "number", unit: "cm", max: 200 },
      { key: "restingHeartRate", label: "Resting heart rate (bpm)", kind: "number", unit: "bpm", int: true, max: 250 },
      notes,
    ],
    summary: (rows) => {
      const weights = [...rows].filter((r) => num(r.weightKg) !== null).sort((a, b) => day(a).localeCompare(day(b))).map((r) => Number(r.weightKg));
      const latest = newest(rows, "weightKg"), first = [...rows].filter((r) => num(r.weightKg) !== null).sort((a, b) => day(a).localeCompare(day(b)))[0];
      const fat = newest(rows, "bodyFatPct"), hr = newest(rows, "restingHeartRate");
      const tiles: Tile[] = [];
      if (latest) tiles.push({ label: "Latest weight", value: `${latest.weightKg} kg`, sublabel: day(latest), sparkline: weights.length >= 2 ? weights.slice(-10) : undefined });
      if (latest && first && first.id !== latest.id) { const change = round1(latest.weightKg - first.weightKg); tiles.push({ label: "Change since first entry", value: `${change > 0 ? "+" : ""}${change} kg`, sublabel: `since ${day(first)}` }); }
      if (fat) tiles.push({ label: "Latest body fat", value: `${fat.bodyFatPct}%`, sublabel: day(fat) });
      if (hr) tiles.push({ label: "Resting heart rate", value: `${hr.restingHeartRate} bpm`, sublabel: day(hr) });
      return tiles;
    },
  },

  daily: {
    key: "daily", label: "Daily log", singular: "day",
    title: (r) => new Date(`${day(r)}T00:00:00Z`).toLocaleDateString(dateLocale(), { weekday: "short", day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" }),
    subtitle: (r) => [r.proteinG != null && `${r.proteinG} g protein`, r.sleepHours != null && `${r.sleepHours} h sleep`, r.waterLiters != null && `${r.waterLiters} L water`, r.steps != null && `${Number(r.steps).toLocaleString("en-US")} steps`, r.energy && `energy ${r.energy}/5`].filter(Boolean).join(" · "),
    amountKey: "caloriesIn", amountLabel: "Calories", formatAmount: (r) => (r.caloriesIn != null ? `${Number(r.caloriesIn).toLocaleString("en-US")} kcal` : "—"),
    defaultDocType: "diet_plan", layout: "rows", orderBy: { date: "desc" },
    fields: [
      { key: "date", label: "Date", kind: "date", required: true, hint: "One entry per day" },
      { key: "caloriesIn", label: "Calories eaten", kind: "number", unit: "kcal", int: true, max: 20000 },
      { key: "proteinG", label: "Protein (g)", kind: "number", unit: "g", int: true, max: 1000 },
      { key: "carbsG", label: "Carbs (g)", kind: "number", unit: "g", int: true, max: 2000 },
      { key: "fatG", label: "Fat (g)", kind: "number", unit: "g", int: true, max: 1000 },
      { key: "waterLiters", label: "Water (litres)", kind: "number", unit: "L", max: 20 },
      { key: "sleepHours", label: "Sleep (hours)", kind: "number", unit: "h", max: 24 },
      { key: "steps", label: "Steps", kind: "number", int: true, max: 200000 },
      { key: "energy", label: "Energy", kind: "select", options: opts([["1", "1 · Drained"], ["2", "2 · Low"], ["3", "3 · Okay"], ["4", "4 · Good"], ["5", "5 · Great"]]) },
      notes,
    ],
    summary: (rows) => {
      const week = since(rows, 7);
      const tile = (label: string, key: string, unit: string, digits = 0) => { const v = average(week, key); return v === null ? [] : [{ label, value: `${digits ? round1(v) : Math.round(v).toLocaleString("en-US")} ${unit}`, sublabel: "7-day average" }]; };
      return [...tile("Calories", "caloriesIn", "kcal"), ...tile("Protein", "proteinG", "g"), ...tile("Sleep", "sleepHours", "h", 1), ...tile("Steps", "steps", "")];
    },
  },

  dexa: {
    key: "dexa", label: "Body scans", singular: "body scan",
    title: (r) => `Scan · ${day(r, "scanDate")}`, subtitle: (r) => [r.facility, r.scannerModel].filter(Boolean).join(" · "),
    amountKey: "bodyFatPct", amountLabel: "Body fat", formatAmount: (r) => (r.bodyFatPct != null ? `${r.bodyFatPct}%` : "—"),
    defaultDocType: "dexa_report", layout: "cards", orderBy: { scanDate: "desc" },
    fields: [
      { key: "scanDate", label: "Scan date", kind: "date", required: true },
      { key: "facility", label: "Facility", kind: "text", placeholder: "Clinic or lab" },
      { key: "scannerModel", label: "Scanner model", kind: "text" },
      ...dexaGroupFields,
      notes,
    ],
    summary: (rows) => {
      const latest = rows[0];
      if (!latest) return [];
      const tiles: Tile[] = [{ label: "Scans on file", value: String(rows.length), sublabel: `latest ${day(latest, "scanDate")}` }];
      if (latest.bodyFatPct != null) tiles.push({ label: "Body fat", value: `${latest.bodyFatPct}%`, sublabel: rows[1]?.bodyFatPct != null ? `${round1(latest.bodyFatPct - rows[1].bodyFatPct) > 0 ? "+" : ""}${round1(latest.bodyFatPct - rows[1].bodyFatPct)} vs previous` : "latest scan" });
      if (latest.leanMassKg != null) tiles.push({ label: "Lean mass", value: `${latest.leanMassKg} kg`, sublabel: rows[1]?.leanMassKg != null ? `${round1(latest.leanMassKg - rows[1].leanMassKg) > 0 ? "+" : ""}${round1(latest.leanMassKg - rows[1].leanMassKg)} kg vs previous` : "latest scan" });
      if (latest.visceralFatMassKg != null) tiles.push({ label: "Visceral fat", value: `${latest.visceralFatMassKg} kg`, sublabel: "latest scan" });
      return tiles;
    },
  },

  goals: {
    key: "goals", label: "Goals", singular: "goal",
    title: (r) => r.title, subtitle: (r) => [GOAL_METRICS[r.metric]?.label, r.deadline && `by ${day(r, "deadline")}`].filter(Boolean).join(" · "),
    amountKey: "targetValue", amountLabel: "Target", formatAmount: (r) => `${r.targetValue} ${GOAL_METRICS[r.metric]?.unit ?? ""}`.trim(),
    filterKey: "status", defaultDocType: "other", layout: "cards", orderBy: { createdAt: "desc" },
    fields: [
      { key: "title", label: "Goal", kind: "text", required: true, placeholder: "Get to 78 kg" },
      { key: "metric", label: "Measures", kind: "select", required: true, default: "weight", options: Object.entries(GOAL_METRICS).map(([value, m]) => ({ value, label: m.unit ? `${m.label} (${m.unit})` : m.label })) },
      { key: "targetValue", label: "Target", kind: "number", required: true, negative: true, max: 1e6 },
      { key: "targetMax", label: "Top of the target band", kind: "number", negative: true, max: 1e6 },
      { key: "startValue", label: "Starting value", kind: "number", negative: true, max: 1e6, hint: "Where you began. Leave empty to use your first entry." },
      { key: "currentValue", label: "Current value (custom goals)", kind: "number", negative: true, max: 1e6, hint: "The other goals are measured from your logs." },
      { key: "deadline", label: "Deadline", kind: "date" },
      { key: "status", label: "Status", kind: "select", required: true, default: "active", options: opts([["active", "Active"], ["achieved", "Achieved"], ["paused", "Paused"]]) },
      notes,
    ],
    summary: (rows) => {
      const count = (status: string) => rows.filter((r) => r.status === status).length;
      return [{ label: "Active", value: String(count("active")) }, { label: "Achieved", value: String(count("achieved")) }, { label: "Paused", value: String(count("paused")) }];
    },
  },
};

export const FITNESS_KEYS = Object.keys(FITNESS_SECTIONS) as FitnessKey[];
