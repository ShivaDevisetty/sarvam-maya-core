// Backup schedule maths (no imports, so the check script can run it directly).
type Schedule = { backupSchedule: string; backupTime: string; backupWeekday: number };

// The most recent moment a scheduled backup was due (in the dashboard's time zone), or null when it's off.
export function lastDue(s: Schedule, now: Date, tz: string): Date | null {
  if (s.backupSchedule === "off") return null;
  const [h, m] = s.backupTime.split(":").map(Number);
  for (let back = 0; back <= 7; back++) {
    const day = new Date(now.getTime() - back * 86_400_000);
    const parts = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", weekday: "short" }).formatToParts(day).map((x) => [x.type, x.value]));
    const weekday = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(parts.weekday);
    if (s.backupSchedule === "weekly" && weekday !== s.backupWeekday) continue;
    const due = zonedTime(Number(parts.year), Number(parts.month), Number(parts.day), h, m, tz);
    if (due.getTime() <= now.getTime()) return due;
  }
  return null;
}

// Wall-clock time in a time zone -> the actual instant.
export function zonedTime(y: number, mo: number, d: number, h: number, mi: number, tz: string) {
  const guess = Date.UTC(y, mo - 1, d, h, mi);
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).formatToParts(new Date(guess)).map((x) => [x.type, x.value]));
  const asLocal = Date.UTC(Number(p.year), Number(p.month) - 1, Number(p.day), Number(p.hour), Number(p.minute));
  return new Date(guess - (asLocal - guess));
}
export const TZ = process.env.DASHBOARD_TZ || "America/Chicago";
