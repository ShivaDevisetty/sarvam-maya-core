import { en } from "chrono-node";
import { dateLocale, hour12 } from "./displayState";

// Plain-English quick add (chrono-node, English only, runs in the browser; no AI model, nothing leaves the device).
//   "Renew passport next Friday"   -> title "Renew passport", date next Friday (no time)
//   "dentist tomorrow at 4pm !"    -> title "dentist", date tomorrow 16:00, important
// A trailing "!" marks it important. Words like "on", "by", "at" left before the date are dropped.
export type QuickAdd = { title: string; date: Date | null; hasTime: boolean; important: boolean; matched: string | null };

export function parseQuickAdd(text: string, ref = new Date()): QuickAdd {
  let input = text.trim();
  const important = /\s*!+$/.test(input);
  if (important) input = input.replace(/\s*!+$/, "");
  const hit = en.parse(input, ref, { forwardDate: true })[0];
  if (!hit) return { title: input, date: null, hasTime: false, important, matched: null };
  const before = input.slice(0, hit.index).replace(/\s+(on|by|at|for|due|before|from|in)\s*$/i, "");
  const title = `${before} ${input.slice(hit.index + hit.text.length)}`.replace(/\s+/g, " ").replace(/^[\s,.-]+|[\s,.-]+$/g, "");
  const hasTime = hit.start.isCertain("hour");
  const date = hit.start.date();
  if (!hasTime) date.setHours(0, 0, 0, 0);
  // Nothing left but the date ("tomorrow"): keep the whole text as the title.
  return title ? { title, date, hasTime, important, matched: hit.text } : { title: input, date: null, hasTime: false, important, matched: null };
}

// "Fri 9 Oct" or "Thu 1 Oct, 4:00 PM"
export function describeWhen(q: QuickAdd) {
  if (!q.date) return "";
  const day = q.date.toLocaleDateString(dateLocale(), { weekday: "short", day: "numeric", month: "short" });
  return q.hasTime ? `${day}, ${q.date.toLocaleTimeString(dateLocale(), { hour12: hour12(),  hour: "numeric", minute: "2-digit" })}` : day;
}

// Local calendar date as YYYY-MM-DD (what date-only fields store), without UTC drift.
export const ymd = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
