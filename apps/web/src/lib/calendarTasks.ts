// To-Do tasks as a Calendar layer: Calendar reads the data owner's tasks (GET /api/tasks?from=&to=) and shows each on
// its day; a task with a time (reminderAt) also sits at that time in Week and Day. Nothing is copied. No "@/" imports:
// calendar.check.ts runs this under plain ts-node.

export type CalendarTask = {
  id: string; title: string; notes: string | null; list: string;
  dueDate: string | null; reminderAt: string | null; completed: boolean; important: boolean;
};

export const TASK_MINUTES = 30; // how tall a timed task is in Week and Day

// A task's day (dueDate is UTC midnight of its calendar day).
export const taskDay = (t: CalendarTask) => (t.dueDate ? t.dueDate.slice(0, 10) : null);

// Minutes after local midnight of a task's time, or null when it has none.
export function taskMinutes(t: CalendarTask): number | null {
  if (!t.reminderAt) return null;
  const at = new Date(t.reminderAt);
  return Number.isNaN(at.getTime()) ? null : at.getHours() * 60 + at.getMinutes();
}

// The tasks on a day (YYYY-MM-DD): timed ones by time, then the rest in their To-Do order.
export function tasksOn(tasks: CalendarTask[], key: string): CalendarTask[] {
  const on = tasks.filter((t) => taskDay(t) === key);
  return [...on.filter((t) => taskMinutes(t) !== null).sort((a, b) => taskMinutes(a)! - taskMinutes(b)!), ...on.filter((t) => taskMinutes(t) === null)];
}

// What the layer shows: nothing when it's off; finished tasks only when "Show finished tasks" is on.
export const shownTasks = (tasks: CalendarTask[], layer: { on: boolean; done: boolean }) =>
  (layer.on ? tasks.filter((t) => layer.done || !t.completed) : []);

// The days a range query asks for: YYYY-MM-DD, from (inclusive) to (exclusive), at most 62 days apart. Null if not.
const YMD = /^\d{4}-\d{2}-\d{2}$/;
export function taskRange(from: string | null, to: string | null): { from: Date; to: Date } | null {
  if (!from || !to || !YMD.test(from) || !YMD.test(to)) return null;
  const a = new Date(`${from}T00:00:00.000Z`), b = new Date(`${to}T00:00:00.000Z`);
  if (Number.isNaN(a.getTime()) || Number.isNaN(b.getTime()) || b <= a || b.getTime() - a.getTime() > 62 * 86400000) return null;
  return { from: a, to: b };
}

// The tasks grouped by day once (each day in tasksOn's order), so the grids look a day up instead of filtering.
export function tasksByDay(tasks: CalendarTask[]): Map<string, CalendarTask[]> {
  const days = new Map<string, CalendarTask[]>();
  for (const day of new Set(tasks.flatMap((t) => taskDay(t) ?? []))) days.set(day, tasksOn(tasks, day));
  return days;
}

// Where a timed task sits in a 24-hour column: TASK_MINUTES long, kept inside the day (23:45 sits at 23:30).
export function taskSpan(t: CalendarTask): [number, number] | null {
  const m = taskMinutes(t);
  if (m === null) return null;
  const start = Math.min(m, 24 * 60 - TASK_MINUTES);
  return [start, start + TASK_MINUTES];
}
