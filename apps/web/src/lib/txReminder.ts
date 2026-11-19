// Cashflow's transaction reminder (Settings › Notifications, from Cashew): a push alert to add the day's transactions,
// at a chosen evening hour. /api/cron/reminders sends it; a GitHub Actions schedule (.github/workflows/reminders.yml)
// calls that every hour from 17:00 to 23:00 India time, because Vercel's free cron runs once a day. So the hour, the
// day it was sent and the day the app was opened are all India time (REMINDER_TZ), whatever the account's timezone:
// a schedule in one zone can only keep hours in that zone. No `@/` imports: txReminder.check.ts runs this under ts-node.

export const REMINDER_TZ = "Asia/Kolkata";
export const REMINDER_MODES = ["unopened", "daily"] as const;
export type ReminderMode = (typeof REMINDER_MODES)[number];
// The hours the schedule covers; the Settings picker offers only these.
export const REMINDER_HOURS = [17, 18, 19, 20, 21, 22, 23] as const;

export const isReminderMode = (v: unknown): v is ReminderMode => (REMINDER_MODES as readonly unknown[]).includes(v);
export const isReminderHour = (v: unknown): v is number => (REMINDER_HOURS as readonly unknown[]).includes(v);

// The day (YYYY-MM-DD) and hour (0-23) at `now`, India time.
export function reminderDay(now: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: REMINDER_TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}
export function reminderHour(now: Date): number {
  return Number(new Intl.DateTimeFormat("en-GB", { timeZone: REMINDER_TZ, hour: "2-digit", hourCycle: "h23" }).format(now));
}

// A @db.Date column's value as its day, and a day as the value to store.
export const dayOf = (d: Date | null | undefined): string | null => (d ? d.toISOString().slice(0, 10) : null);
export const dateOf = (day: string): Date => new Date(`${day}T00:00:00.000Z`);

// Whether the reminder goes now: not yet sent today, the chosen hour has come (a late scheduled run still sends it the
// same evening), and for "unopened", no page of the app loaded today.
export function reminderDue(u: { mode: string; hour: number; lastOpenedOn: Date | null; sentOn: Date | null }, now: Date): boolean {
  const today = reminderDay(now);
  if (dayOf(u.sentOn) === today) return false;
  if (reminderHour(now) < u.hour) return false;
  if (u.mode !== "daily" && dayOf(u.lastOpenedOn) === today) return false;
  return true;
}
