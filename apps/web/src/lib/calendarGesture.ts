// Moving and resizing a timed event on the week and day grids: where a drag puts it, kept free of React and of `@/`
// imports so calendar.check.ts can test it. Minutes count from the local midnight of the event's day.

export const SNAP = 15; // minutes
export const MIN_LENGTH = 15;
export const DAY_MINUTES = 1440;
export type Span = { start: number; end: number };
export type Gesture = "move" | "start" | "end";

export const snap = (minutes: number) => Math.round(minutes / SNAP) * SNAP;
const clamp = (value: number, low: number, high: number) => Math.min(Math.max(value, low), high);

// The span a drag gives: a move keeps the length and snaps the start; an edge snaps only itself and keeps 15 minutes
// between start and end. `ok` is false when a move would run past midnight (left for a later decision).
export function dragSpan(gesture: Gesture, from: Span, pointer: number, grab: number): { span: Span; ok: boolean } {
  if (gesture === "start") return { span: { start: clamp(snap(pointer), 0, from.end - MIN_LENGTH), end: from.end }, ok: true };
  if (gesture === "end") return { span: { start: from.start, end: clamp(snap(pointer), from.start + MIN_LENGTH, DAY_MINUTES) }, ok: true };
  const length = from.end - from.start;
  const start = Math.max(0, snap(pointer - grab));
  return { span: { start, end: start + length }, ok: start + length <= DAY_MINUTES };
}

// A day plus minutes from its midnight. Built from the calendar date with setHours, never by adding 24 hours, so the
// clock time stays the same on the days the clocks change.
export function atMinutes(day: Date, minutes: number): Date {
  const at = new Date(day.getFullYear(), day.getMonth(), day.getDate());
  at.setHours(0, minutes, 0, 0);
  return at;
}

// The span of an event that can be dragged, or null: all-day and repeating events stay as they are (moving one
// occurrence would move the whole series), and so does anything that doesn't start and end on the same day.
// An event without an end shows as an hour, and moving it keeps it without one.
export function editableSpan(event: { startsAt: string; endsAt: string | null; allDay: boolean; repeatRule: string }): Span | null {
  if (event.allDay || event.repeatRule !== "none") return null;
  const start = new Date(event.startsAt);
  if (Number.isNaN(start.getTime())) return null;
  const startMinutes = start.getHours() * 60 + start.getMinutes();
  if (!event.endsAt) return startMinutes + 60 <= DAY_MINUTES ? { start: startMinutes, end: startMinutes + 60 } : null;
  const end = new Date(event.endsAt);
  const nextMidnight = atMinutes(start, DAY_MINUTES).getTime();
  if (Number.isNaN(end.getTime()) || end.getTime() <= start.getTime() || end.getTime() > nextMidnight) return null;
  return { start: startMinutes, end: end.getTime() === nextMidnight ? DAY_MINUTES : end.getHours() * 60 + end.getMinutes() };
}

// The times to save for a span on a day. A moved event without an end keeps none; a resized one gets one.
export function savedTimes(day: Date, span: Span, gesture: Gesture, hadEnd: boolean) {
  return { startsAt: atMinutes(day, span.start).toISOString(), endsAt: hadEnd || gesture !== "move" ? atMinutes(day, span.end).toISOString() : null };
}
