// Cashflow's transaction reminder (Settings › Notifications, from Sarvix): a push alert to add the day's transactions,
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

// The other modules' alerts (Settings › Notifications, since 2026-11-20).
// My IDs: documents whose expiry date (a day, kept at UTC midnight) falls from today to a week ahead, India time. The
// daily job checks them, so `to` is exclusive and a document is caught on each of its last eight days until alerted.
export const ID_ALERT_DAYS = 7;
export function idExpiryWindow(now: Date): { from: Date; to: Date } {
  const from = dateOf(reminderDay(now));
  return { from, to: new Date(from.getTime() + (ID_ALERT_DAYS + 1) * 86_400_000) };
}
// What the alert says: the kind of document and when, never its number.
export function idExpiryText(type: string, expiry: Date, now: Date): { title: string; body: string } {
  const days = Math.round((dateOf(dayOf(expiry)!).getTime() - dateOf(reminderDay(now)).getTime()) / 86_400_000);
  const when = days <= 0 ? "today" : days === 1 ? "tomorrow" : `in ${days} days`;
  return { title: `${type} expires ${when}`, body: "Open My IDs to plan the renewal." };
}
// To-Do: a task's reminder goes out on the evening run after its time, up to two hours late (a run can be late or
// missed), and once per reminder time: changing the time lets it go again.
export const TASK_REMINDER_LATE_MS = 2 * 3_600_000;
export const taskReminderWindow = (now: Date) => ({ from: new Date(now.getTime() - TASK_REMINDER_LATE_MS), to: now });
