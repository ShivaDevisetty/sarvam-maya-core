// Calendar layers from other modules (bills, renewals, birthdays and anniversaries, trips, ID expiry): read from each
// module by GET /api/calendar/layers, never copied. This file holds the date maths; no "@/" imports, so calendar.check.ts
// runs it under plain ts-node. Every day is a "YYYY-MM-DD" key (stored dates are read as their UTC day).
import { CATEGORY_COLORS } from "../theme/palettes";

export type LayerSource = "bills" | "renewals" | "birthdays" | "trips" | "ids";
export type LayerItem = {
  id: string; // unique per occurrence (source, record and day)
  source: LayerSource;
  title: string;
  day: string;
  endDay?: string; // trips: the last day (inclusive)
  kind?: "birthday" | "anniversary" | "expiry" | "expiry-soon";
  amount?: number;
  currency?: string;
  note?: string; // "Paid", "Monthly", the trip's destination
  href: string; // the record in its own module
};

export const LAYER_SOURCES: { key: LayerSource; label: string; color: string }[] = [
  { key: "bills", label: "Bills", color: CATEGORY_COLORS[8] },
  { key: "renewals", label: "Subscription renewals", color: CATEGORY_COLORS[5] },
  { key: "birthdays", label: "Birthdays and anniversaries", color: CATEGORY_COLORS[7] },
  { key: "trips", label: "Trips", color: CATEGORY_COLORS[2] },
  { key: "ids", label: "ID expiry", color: CATEGORY_COLORS[13] },
];
export const SOURCE_COLOR = Object.fromEntries(LAYER_SOURCES.map((s) => [s.key, s.color])) as Record<LayerSource, string>;
// The source's colour for an icon on its light tint: darkened toward the text colour so it reads (3:1) in both themes.
export const iconColor = (source: LayerSource) => `color-mix(in oklab, ${SOURCE_COLOR[source]} 75%, var(--text))`;
export const SOURCE_LABEL = Object.fromEntries(LAYER_SOURCES.map((s) => [s.key, s.label])) as Record<LayerSource, string>;
// A short name for one item, where a row is narrow (a phone's day list): "Bill", "Birthday", "ID".
export const shortLabel = (item: LayerItem) => (item.kind === "anniversary" ? "Anniversary" : ({ bills: "Bill", renewals: "Renewal", birthdays: "Birthday", trips: "Trip", ids: "ID" } as const)[item.source]);
export const EXPIRY_NOTICE_DAYS = 30; // an ID's early reminder

export const dayOf = (d: Date) => d.toISOString().slice(0, 10);
const parts = (day: string) => day.split("-").map(Number) as [number, number, number];
const daysIn = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate(); // m is 1-12
const key = (y: number, m: number, d: number) => `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
export const plusDays = (day: string, n: number) => dayOf(new Date(Date.parse(`${day}T00:00:00Z`) + n * 86400000));

// The anchor moved by n months, kept on the same day of the month where it exists (the 31st falls on a short month's
// last day, and comes back to the 31st the month after).
export function plusMonths(anchor: string, n: number): string {
  const [y, m, d] = parts(anchor);
  const total = (y * 12 + (m - 1)) + n;
  const ty = Math.floor(total / 12), tm = (total % 12) + 1;
  return key(ty, tm, Math.min(d, daysIn(ty, tm)));
}

const STEP: Record<string, { months?: number; days?: number }> = { weekly: { days: 7 }, monthly: { months: 1 }, quarterly: { months: 3 }, yearly: { months: 12 } };

// The days a repeating date falls on in [from, to), from the anchor onwards (never before it). Unknown cycles are monthly.
export function repeats(anchor: string, cycle: string, from: string, to: string): string[] {
  const step = STEP[cycle.toLowerCase()] ?? STEP.monthly;
  const out: string[] = [];
  if (step.days) {
    const gap = Math.max(0, Math.floor((Date.parse(from) - Date.parse(anchor)) / 86400000 / step.days) - 1);
    for (let k = gap; k < gap + 20; k++) { const day = plusDays(anchor, k * step.days); if (day >= to) break; if (day >= from) out.push(day); }
    return out;
  }
  const [fy, fm] = parts(from), [ay, am] = parts(anchor);
  const gap = Math.max(0, Math.floor(((fy - ay) * 12 + (fm - am)) / step.months!) - 1);
  for (let k = gap; k < gap + 20; k++) { const day = plusMonths(anchor, k * step.months!); if (day >= to) break; if (day >= from) out.push(day); }
  return out;
}

// A yearly date (birthday, anniversary) in [from, to): its month and day in each year the range touches. 29 February
// falls on 28 February in other years. The stored year doesn't matter.
export function yearly(date: string, from: string, to: string): string[] {
  const [, m, d] = parts(date);
  const [fy] = parts(from), [ty] = parts(to);
  const out: string[] = [];
  for (let y = fy; y <= ty; y++) { const day = key(y, m, Math.min(d, daysIn(y, m))); if (day >= from && day < to) out.push(day); }
  return out;
}

// The months (1-12) that [from, to) touches: the birthday query asks the database for these only.
export function monthsOf(from: string, to: string): number[] {
  const out = new Set<number>();
  for (let day = from; day < to && out.size < 12; day = plusMonths(day.slice(0, 8) + "01", 1)) out.add(parts(day)[1]);
  return [...out];
}

// Does a span of days [start, end] (end inclusive) touch [from, to)?
export const touches = (start: string, end: string, from: string, to: string) => start < to && end >= from;

// The days of [from, to) a layer item covers (a trip: each of its days in the range).
export function itemDays(item: LayerItem, from: string, to: string): string[] {
  const out: string[] = [];
  for (let day = item.day < from ? from : item.day; day <= (item.endDay ?? item.day) && day < to && out.length < 62; day = plusDays(day, 1)) out.push(day);
  return out;
}

// The items grouped by the days they cover in [from, to), in a fixed source order.
export function itemsByDay(items: LayerItem[], from: string, to: string): Map<string, LayerItem[]> {
  const order = LAYER_SOURCES.map((s) => s.key);
  const days = new Map<string, LayerItem[]>();
  for (const item of [...items].sort((a, b) => order.indexOf(a.source) - order.indexOf(b.source))) {
    for (const day of itemDays(item, from, to)) days.set(day, [...(days.get(day) ?? []), item]);
  }
  return days;
}
