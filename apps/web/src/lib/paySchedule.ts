import { addCalendarMonths } from "./financeMath";

// When pay arrives (Cashflow > Planning): one model for all five ways. Dates are YYYY-MM-DD keys.
//   weekly, biweekly   `anchor` is any payday; the others follow every 7 or 14 days, before it as well as after
//   twice-monthly      `days` holds two days of the month
//   monthly            `days` holds one day of the month
//   irregular          `anchor` is the next payday, typed by hand; once it's past there is none until it's typed again
// A day a month doesn't have (31 in April) falls on that month's last day. No @/ imports (check:planning).
export const CADENCES = ["weekly", "biweekly", "twice-monthly", "monthly", "irregular"] as const;
export type Cadence = (typeof CADENCES)[number];
export type PaySchedule = { cadence: Cadence; anchor: string | null; days: number[] };
export const CADENCE_LABEL: Record<Cadence, string> = { weekly: "Every week", biweekly: "Every two weeks", "twice-monthly": "Twice a month", monthly: "Once a month", irregular: "No fixed day" };

const DAY_MS = 86_400_000;
const ms = (key: string) => Date.parse(`${key}T00:00:00Z`);
const keyOf = (value: number) => new Date(value).toISOString().slice(0, 10);
const isKey = (value: unknown): value is string => typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(ms(value)) && keyOf(ms(value)) === value;
// Typing a year passes through 0002 and 0202: such a date is never a payday.
const FAR = "2100-01-01";
const isPayDate = (value: unknown): value is string => isKey(value) && value >= "2000-01-01" && value < FAR;
const isDay = (value: unknown) => Number.isInteger(value) && (value as number) >= 1 && (value as number) <= 31;

export function isPaySchedule(value: unknown): value is PaySchedule {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const { cadence, anchor, days } = value as Partial<PaySchedule>;
  if (!CADENCES.includes(cadence as Cadence) || !Array.isArray(days) || !days.every(isDay) || (anchor !== null && !isPayDate(anchor))) return false;
  if (cadence === "twice-monthly") return days.length === 2 && days[0] < days[1];
  if (cadence === "monthly") return days.length === 1;
  return isPayDate(anchor) && days.length === 0;
}

// A plan saved before schedules had only a day of the month (1 to 28).
export const scheduleOf = (plan: { payday: number; schedule?: unknown }): PaySchedule =>
  isPaySchedule(plan.schedule) ? plan.schedule : { cadence: "monthly", anchor: null, days: [plan.payday] };

const onDay = (month: string, day: number) => {
  const last = new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0)).getUTCDate();
  return `${month}-${String(Math.min(day, last)).padStart(2, "0")}`;
};

// Every payday after `after`, up to and including `to`, in order.
export function paydaysBetween(schedule: PaySchedule, after: string, to: string): string[] {
  const { cadence, anchor, days } = schedule;
  if (to > FAR) to = FAR; // a goal dated in the year 9999 asks about no payday that matters
  if (cadence === "irregular") return anchor && anchor > after && anchor <= to ? [anchor] : [];
  if (cadence === "weekly" || cadence === "biweekly") {
    const step = (cadence === "weekly" ? 7 : 14) * DAY_MS;
    const found: string[] = [];
    for (let at = ms(anchor!) + Math.ceil((ms(after) + DAY_MS - ms(anchor!)) / step) * step; at <= ms(to); at += step) found.push(keyOf(at));
    return found;
  }
  const found = new Set<string>(); // two days can fall on one (30 and 31 in February)
  for (let month = after.slice(0, 7); month <= to.slice(0, 7); month = addCalendarMonths(`${month}-01`, 1).slice(0, 7)) {
    for (const day of days) {
      const date = onDay(month, day);
      if (date > after && date <= to) found.add(date);
    }
  }
  return [...found].sort();
}

// The first payday after today (one today has been paid), or null when none is known.
export const nextPayday = (schedule: PaySchedule, today: string): string | null =>
  paydaysBetween(schedule, today, addCalendarMonths(today, 2))[0] ?? (schedule.cadence === "irregular" && schedule.anchor && schedule.anchor > today ? schedule.anchor : null);

// What to put aside from each payday to reach a goal by its date, rounded up to the cent so the last one isn't short.
// `paydays` counts from after today up to and including the date; 0 means no payday is known before then, and the whole
// amount is left to find.
export function setAside(targetMinor: number, savedMinor: number, targetDate: string, today: string, schedule: PaySchedule) {
  const left = Math.max(0, targetMinor - savedMinor);
  const paydays = targetDate > today ? paydaysBetween(schedule, today, targetDate).length : 0;
  return { leftMinor: left, paydays, perPaydayMinor: paydays ? Math.ceil(left / paydays) : null };
}
