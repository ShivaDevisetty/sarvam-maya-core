// Shared calendar helpers: date keys, holiday feed parsing, and side-by-side layout for overlapping events.

import { dateLocale, hour12 } from "./displayState";
export type CalendarEvent = { id: string; title: string; startsAt: string; endsAt: string | null; location: string | null; notes: string | null; color: string; icon: string; allDay: boolean; repeatRule: string; participants: string[]; reminderEnabled: boolean; category: string | null };
export type HolidayCountry = "US" | "IN";
export type Holiday = { date: string; name: string; country: HolidayCountry; kind: "public" | "observance" };

// Event colours (stored names) and holiday colours as CSS colours; tiles mix them with the surface so dark mode works.
export const EVENT_COLORS: Record<string, string> = { lavender: "var(--accent)", mint: "#10b981", peach: "#f97316", periwinkle: "#0ea5e9" };
export const HOLIDAY_COLORS: Record<HolidayCountry, string> = { US: "#2563eb", IN: "#16a34a" };
export const COUNTRY_NAME: Record<HolidayCountry, string> = { US: "United States", IN: "India" };
export const tint = (color: string, amount = 18) => `color-mix(in oklab, ${color} ${amount}%, var(--surface))`;

export const dateKey = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
export const addDays = (date: Date, days: number) => { const next = new Date(date); next.setDate(next.getDate() + days); return next; };
export const startOfDay = (date: Date) => { const next = new Date(date); next.setHours(0, 0, 0, 0); return next; };
export const timeLabel = (date: Date) => date.toLocaleTimeString(dateLocale(), { hour12: hour12(),  hour: "numeric", minute: "2-digit" });

// The timed part of an event that falls on one day, in minutes from midnight (null if none of it does).
// Events without an end last an hour.
export function minutesOn(event: CalendarEvent, day: Date): [number, number] | null {
  const dayStart = startOfDay(day).getTime();
  const dayEnd = addDays(startOfDay(day), 1).getTime(); // not +24h: DST days are 23 or 25 hours
  const start = new Date(event.startsAt).getTime();
  const end = event.endsAt ? new Date(event.endsAt).getTime() : start + 3600000;
  if (start >= dayEnd || Math.max(end, start + 1) <= dayStart) return null;
  return [Math.max(0, (start - dayStart) / 60000), Math.min(1440, (end - dayStart) / 60000)];
}
// All-day events cover every day from their start date to their end date.
export const coversDay = (event: CalendarEvent, key: string) => key >= dateKey(new Date(event.startsAt)) && key <= dateKey(new Date(event.endsAt ?? event.startsAt));

// All-day holidays from an iCalendar feed (Google's public holiday calendars). Google marks each one
// "Public holiday" or "Observance" in DESCRIPTION.
export function parseIcsHolidays(ics: string, country: HolidayCountry): Holiday[] {
  const text = ics.replace(/\r?\n[ \t]/g, ""); // unfold continuation lines
  return text.split("BEGIN:VEVENT").slice(1).flatMap((block) => {
    const field = (key: string) => block.match(new RegExp(`^${key}[;:][^\\r\\n]*`, "m"))?.[0].replace(/^[^:]*:/, "") ?? "";
    const day = field("DTSTART").match(/^(\d{4})(\d{2})(\d{2})/);
    const name = field("SUMMARY").replace(/\\([,;\\])/g, "$1").replace(/\\n/gi, " ").trim();
    if (!day || !name) return [];
    return [{ date: `${day[1]}-${day[2]}-${day[3]}`, name, country, kind: /^Public holiday/i.test(field("DESCRIPTION")) ? "public" : "observance" }];
  });
}

// Overlapping timed events share the column width, like Outlook: each cluster of overlaps gets as many
// columns as it needs and every event takes the first free one. start/end are minutes from midnight.
export type Placed<T> = { item: T; start: number; end: number; col: number; cols: number };
export function layoutDay<T>(items: { item: T; start: number; end: number }[]): Placed<T>[] {
  const sorted = [...items].sort((a, b) => a.start - b.start || b.end - a.end);
  const placed: Placed<T>[] = [];
  let cluster: Placed<T>[] = [];
  let clusterEnd = -Infinity;
  const flush = () => { const cols = Math.max(...cluster.map((p) => p.col)) + 1; cluster.forEach((p) => (p.cols = cols)); placed.push(...cluster); cluster = []; };
  for (const entry of sorted) {
    if (cluster.length && entry.start >= clusterEnd) flush();
    const taken = new Set(cluster.filter((p) => p.end > entry.start).map((p) => p.col));
    let col = 0;
    while (taken.has(col)) col += 1;
    cluster.push({ ...entry, col, cols: 1 });
    clusterEnd = Math.max(clusterEnd, entry.end);
  }
  if (cluster.length) flush();
  return placed;
}
