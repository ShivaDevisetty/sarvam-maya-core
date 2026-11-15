// To-Do planned dates. A task's dueDate is stored as UTC midnight of its calendar day, so its day is the first 10
// characters; "today" is the browser's local calendar day. Everything here works on YYYY-MM-DD strings.

import { dateLocale } from "./displayState";
export const localYmd = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const toDate = (ymd: string) => new Date(`${ymd}T00:00:00Z`);
export const addDays = (ymd: string, n: number) => new Date(toDate(ymd).getTime() + n * 86400000).toISOString().slice(0, 10);
export const daysBetween = (from: string, to: string) => Math.round((toDate(to).getTime() - toDate(from).getTime()) / 86400000);
// Next Monday (a week from today when today is Monday).
export const nextWeek = (today: string) => addDays(today, ((8 - toDate(today).getUTCDay()) % 7) || 7);

// To-Do groups by when a task is due (Reminders-style); undated and finished tasks get their own groups.
export type WhenGroup = "overdue" | "today" | "week" | "month" | "later" | "none" | "done";
export const WHEN_GROUPS: { key: WhenGroup; label: string }[] = [
  { key: "overdue", label: "Overdue" }, { key: "today", label: "Today" }, { key: "week", label: "This week" }, { key: "month", label: "This month" },
  { key: "later", label: "Later" }, { key: "none", label: "No date" }, { key: "done", label: "Done" },
];
// This week = the next 7 days, this month = the next 31 days.
export function whenGroup(day: string | null, today: string, completed = false): WhenGroup {
  if (completed) return "done";
  if (!day) return "none";
  const d = daysBetween(today, day);
  return d < 0 ? "overdue" : d === 0 ? "today" : d <= 7 ? "week" : d <= 31 ? "month" : "later";
}

// "Today", "Tomorrow", "Yesterday", "Wednesday" (later this week), "Tue 20 Oct", or "Tue 5 Jan 2027" in another year.
export function dayLabel(day: string, today: string) {
  const d = daysBetween(today, day);
  if (d === 0) return "Today";
  if (d === 1) return "Tomorrow";
  if (d === -1) return "Yesterday";
  const date = toDate(day);
  if (d > 1 && d <= 6) return date.toLocaleDateString(dateLocale(), { weekday: "long", timeZone: "UTC" });
  return date.toLocaleDateString(dateLocale(), { weekday: "short", day: "numeric", month: "short", ...(day.slice(0, 4) === today.slice(0, 4) ? {} : { year: "numeric" }), timeZone: "UTC" }).replace(/,/g, "");
}

// The 7 days of the week holding `today`, starting on `start` (0 Sunday, 1 Monday, 6 Saturday): To-Do's week strip.
export function weekDays(today: string, start: number): string[] {
  const first = addDays(today, -((toDate(today).getUTCDay() - start + 7) % 7));
  return Array.from({ length: 7 }, (_, i) => addDays(first, i));
}

// A task's time of day is its reminderAt (an instant; nothing fires yet). Moving the task to another day keeps the
// clock time in the browser's zone; no day means no time.
export function timeOnDay(reminderAt: string | null, day: string | null): string | null {
  if (!reminderAt || !day) return null;
  const t = new Date(reminderAt);
  if (Number.isNaN(t.getTime())) return null;
  const [y, m, d] = day.split("-").map(Number);
  return new Date(y, m - 1, d, t.getHours(), t.getMinutes()).toISOString();
}

// "Next up" among open tasks (in the page's order): the soonest timed task today that hasn't started; else the first
// task due today; else the oldest overdue one; else the soonest planned one (by day, then time). Undated tasks never are.
type Dated = { dueDate: string | null; reminderAt: string | null; completed: boolean };
export function nextUp<T extends Dated>(tasks: T[], today: string, now: number): T | null {
  const open = tasks.filter((t) => !t.completed && t.dueDate);
  const day = (t: T) => t.dueDate!.slice(0, 10);
  const at = (t: T) => (t.reminderAt ? new Date(t.reminderAt).getTime() : NaN);
  const dueToday = open.filter((t) => day(t) === today);
  const coming = dueToday.filter((t) => at(t) >= now).sort((a, b) => at(a) - at(b));
  const byWhen = (a: T, b: T) => day(a).localeCompare(day(b)) || (at(a) || Infinity) - (at(b) || Infinity);
  const others = open.filter((t) => day(t) !== today).sort(byWhen); // overdue first (oldest), then planned (soonest)
  return coming[0] ?? dueToday[0] ?? others[0] ?? null;
}
