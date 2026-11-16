// Fitness › logging helpers (weight, diet phases). Days are YYYY-MM-DD strings.
import { addDays, daysBetween } from "./taskDates";

// Reports, scans and diet plans uploaded in Fitness are kept in Files › Documents › Fitness.
export const FITNESS_FOLDER = "Fitness"; // = MODULE_FOLDERS.fitness

export type WeighIn = { id: string; day: string; kg: number; fatPct: number | null };
export type Phase = { id: string; kcalPerDay: number; startDate: string; endDate: string | null; notes: string | null };

const median = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

// A weigh-in that is more than 15% away from the median of its neighbours (3 before, 3 after) is probably a typo,
// like 44 kg between 81 kg entries. Such entries are flagged and left out of the chart, never changed.
export function suspectWeighIns(list: WeighIn[], limit = 0.15): Set<string> {
  const sorted = [...list].sort((a, b) => a.day.localeCompare(b.day));
  const out = new Set<string>();
  sorted.forEach((w, i) => {
    const near = [...sorted.slice(Math.max(0, i - 3), i), ...sorted.slice(i + 1, i + 4)].map((x) => x.kg);
    if (near.length >= 2 && Math.abs(w.kg - median(near)) / median(near) > limit) out.add(w.id);
  });
  return out;
}

// The diet running today: started on or before today and not ended before today (newest wins).
export function currentPhase(phases: Phase[], today: string): Phase | null {
  return [...phases].sort((a, b) => b.startDate.localeCompare(a.startDate)).find((p) => p.startDate <= today && (!p.endDate || p.endDate >= today)) ?? null;
}

// Day n of the diet, its length (null when open-ended) and days left.
export function phaseProgress(p: Phase, today: string) {
  const day = daysBetween(p.startDate, today) + 1;
  const total = p.endDate ? daysBetween(p.startDate, p.endDate) + 1 : null;
  return { day, total, left: total === null ? null : Math.max(0, total - day), pct: total ? Math.min(1, Math.max(0, day / total)) : null };
}

// Days in a row with a weigh-in, ending today, or yesterday while today has none yet.
export function weighInStreak(days: string[], today: string) {
  const logged = new Set(days);
  let day = logged.has(today) ? today : addDays(today, -1), n = 0;
  while (logged.has(day)) { n++; day = addDays(day, -1); }
  return n;
}

// The last trusted weigh-in on or before a day (for "started at 82.4 kg").
export function weightOn(list: WeighIn[], day: string, skip: Set<string> = new Set()) {
  return [...list].filter((w) => !skip.has(w.id) && w.day <= day).sort((a, b) => b.day.localeCompare(a.day))[0] ?? null;
}
