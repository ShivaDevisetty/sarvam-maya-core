// One day's items across Calendar's layers as a single list (ADR 0022): the month grid counts and shades days by it, the
// day panel and List show it. Holidays first, then events (all day, then by time), the other modules' layers, then
// To-Do tasks. No "@/" imports: calendar.check.ts runs this under plain ts-node.
import { coversDay, dateKey, EVENT_COLORS, HOLIDAY_COLORS, type CalendarEvent, type Holiday } from "./calendar";
import { SOURCE_COLOR, shortLabel, type LayerItem } from "./calendarLayers";
import { taskMinutes, type CalendarTask } from "./calendarTasks";

export type Attention = "due" | "overdue" | null;
export type DayItem = {
  id: string;
  kind: "holiday" | "event" | "layer" | "task";
  title: string;
  color: string;
  label: string; // "Holiday", "Event", "Bill", "Task"...
  minutes: number | null; // from local midnight, for timed items
  attention: Attention;
  holiday?: Holiday;
  event?: CalendarEvent;
  layer?: LayerItem;
  task?: CalendarTask;
};
export type DaySources = { events: CalendarEvent[]; holidays: Holiday[]; extras: Map<string, LayerItem[]>; tasks: Map<string, CalendarTask[]> };

// What needs the owner today: a bill due today and not paid, a one-off bill whose day has passed unpaid (a monthly
// bill's earlier months aren't tracked as paid, so they're never called overdue), and an unfinished task due today or
// earlier.
export function attentionOf(item: { layer?: LayerItem; task?: CalendarTask }, day: string, today: string): Attention {
  if (item.layer?.source === "bills") {
    if (item.layer.note === "Paid") return null;
    if (day === today) return "due";
    if (day < today && item.layer.note === undefined) return "overdue";
    return null;
  }
  if (item.task && !item.task.completed) return day === today ? "due" : day < today ? "overdue" : null;
  return null;
}

export function dayItems(key: string, sources: DaySources, taskColor: (task: CalendarTask) => string, today: string): DayItem[] {
  const holidays = sources.holidays.filter((h) => h.date === key).map((h): DayItem => ({
    id: `holiday-${h.country}-${h.date}-${h.name}`, kind: "holiday", title: h.name, color: HOLIDAY_COLORS[h.country], label: "Holiday", minutes: null, attention: null, holiday: h,
  }));
  const events = sources.events
    .filter((e) => (e.allDay ? coversDay(e, key) : dateKey(new Date(e.startsAt)) === key))
    .map((e): DayItem => {
      const at = new Date(e.startsAt);
      return { id: `event-${e.id}-${e.startsAt}`, kind: "event", title: e.title, color: EVENT_COLORS[e.color] ?? EVENT_COLORS.lavender, label: "Event", minutes: e.allDay ? null : at.getHours() * 60 + at.getMinutes(), attention: null, event: e };
    })
    .sort((a, b) => (a.minutes ?? -1) - (b.minutes ?? -1));
  const layers = (sources.extras.get(key) ?? []).map((item): DayItem => ({
    id: `layer-${item.id}`, kind: "layer", title: item.title, color: SOURCE_COLOR[item.source], label: shortLabel(item), minutes: null, attention: attentionOf({ layer: item }, key, today), layer: item,
  }));
  const tasks = (sources.tasks.get(key) ?? []).map((t): DayItem => ({
    id: `task-${t.id}`, kind: "task", title: t.title, color: taskColor(t), label: "Task", minutes: taskMinutes(t), attention: attentionOf({ task: t }, key, today), task: t,
  }));
  return [...holidays, ...events, ...layers, ...tasks];
}

// How strongly a day is shaded: none, 1, 2-3, 4-5, 6 or more. HEAT_TINT is how much accent goes into the surface.
export const heatOf = (count: number): 0 | 1 | 2 | 3 | 4 => (count === 0 ? 0 : count === 1 ? 1 : count <= 3 ? 2 : count <= 5 ? 3 : 4);
export const HEAT_TINT = [0, 8, 16, 26, 40] as const;
export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
