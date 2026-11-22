// The Vault's monthly export reminder (Vault page note): due when this account has done none of these this month,
// counted in the app's reminder time zone (REMINDER_TZ, India time, like the other reminders): an encrypted backup
// (.enc.json), the monthly export, or "Not this month" on the note. It never exports anything itself and carries no
// Vault data. No "@/" imports: exportReminder.check.ts runs this under plain ts-node.
import { REMINDER_TZ } from "../txReminder";

// The Vault activity actions that settle this month's reminder.
export const EXPORT_DONE_ACTIONS = ["backup-export", "monthly-export"] as const;
export const EXPORT_SNOOZE_ACTION = "export-reminder-snoozed";
export const EXPORT_REMINDER_ACTIONS = [...EXPORT_DONE_ACTIONS, EXPORT_SNOOZE_ACTION];

// "YYYY-MM" of a moment in a time zone (en-CA gives the numeric order).
export function monthIn(at: Date, timeZone = REMINDER_TZ): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit" }).format(at).slice(0, 7);
}

// Due unless the latest settling action happened in the same month as `now`, in the reminder time zone.
export function exportReminderDue(latest: Date | null, now = new Date(), timeZone = REMINDER_TZ): boolean {
  return !latest || monthIn(latest, timeZone) !== monthIn(now, timeZone);
}
