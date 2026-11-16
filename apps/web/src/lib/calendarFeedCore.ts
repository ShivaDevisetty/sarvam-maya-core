// Calendar's private feed (ADR 0022): what Google Calendar or an iPhone reads from /api/calendar/feed/<token>.ics. This
// file holds the rules and the iCalendar text (RFC 5545); lib/calendarFeed.ts reads the data. No "@/" imports:
// calendar.check.ts runs this under plain ts-node.

export const FEED_LAYERS = ["events", "tasks", "bills", "renewals", "birthdays", "trips", "ids"] as const;
export type FeedLayer = (typeof FEED_LAYERS)[number];
export const FEED_LABEL: Record<FeedLayer, string> = {
  events: "Your events", tasks: "To-Do tasks", bills: "Bills", renewals: "Subscription renewals", birthdays: "Birthdays and anniversaries", trips: "Trips", ids: "ID expiry",
};
export const FEED_PAST_DAYS = 90;
export const FEED_FUTURE_DAYS = 366;
export const FEED_NAME = "Sarvix Core";

// A link's secret: 24 random bytes as base64url, so exactly 32 characters of [A-Za-z0-9_-].
export const isFeedToken = (token: string) => /^[A-Za-z0-9_-]{32}$/.test(token);

// The calendars a request asked for: known names only, each once; null when it isn't a list of them.
export function feedLayers(input: unknown): FeedLayer[] | null {
  if (!Array.isArray(input) || input.some((v) => typeof v !== "string" || !(FEED_LAYERS as readonly string[]).includes(v))) return null;
  return FEED_LAYERS.filter((l) => input.includes(l));
}

// A time zone the browser sent (to place all-day events on the right date): a real IANA name, or null.
export function feedTimeZone(input: unknown): string | null {
  if (typeof input !== "string" || input.length > 64 || !/^[A-Za-z_+\-/0-9]+$/.test(input)) return null;
  try { new Intl.DateTimeFormat("en-CA", { timeZone: input }); return input; } catch { return null; }
}

export type FeedWhen = { date: string } | { at: Date };
export type FeedEvent = { uid: string; summary: string; start: FeedWhen; end: FeedWhen; location?: string | null; description?: string | null; rrule?: string | null };

// Note: a monthly event on the 29th-31st, or a yearly one on 29 February, follows RFC 5545 here (months without that
// day are skipped), where the Calendar page rolls it into the next month (ADR 0022).
export const RRULE: Record<string, string> = { daily: "FREQ=DAILY", weekly: "FREQ=WEEKLY", monthly: "FREQ=MONTHLY", yearly: "FREQ=YEARLY" };

// The day (YYYY-MM-DD) an instant falls on in a time zone.
export const dayIn = (at: Date, timeZone: string) => new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(at);
// The day after a YYYY-MM-DD day (an all-day event's DTEND is the first day after it).
export function nextDay(day: string): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

// Text values: backslash, semicolon, comma and newlines escaped (RFC 5545 3.3.11).
export const icsText = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r\n|\r|\n/g, "\\n");
// Lines longer than 75 bytes continue on the next line after a space, never splitting a character (RFC 5545 3.1).
export function fold(line: string): string {
  const encoder = new TextEncoder();
  const out: string[] = [];
  let current = "", bytes = 0;
  for (const ch of line) {
    const size = encoder.encode(ch).length;
    if (bytes + size > (out.length ? 74 : 75)) { out.push(current); current = ""; bytes = 0; }
    current += ch;
    bytes += size;
  }
  out.push(current);
  return out.join("\r\n ");
}
const stamp = (at: Date) => at.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
const when = (name: "DTSTART" | "DTEND", w: FeedWhen) => ("date" in w ? `${name};VALUE=DATE:${w.date.replace(/-/g, "")}` : `${name}:${stamp(w.at)}`);

export function buildIcs(events: FeedEvent[], now: Date): string {
  const lines = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Sarvix Core//Calendar//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
    `X-WR-CALNAME:${FEED_NAME}`, "REFRESH-INTERVAL;VALUE=DURATION:PT1H", "X-PUBLISHED-TTL:PT1H",
  ];
  for (const e of events) {
    lines.push("BEGIN:VEVENT", `UID:${e.uid}`, `DTSTAMP:${stamp(now)}`, when("DTSTART", e.start), when("DTEND", e.end), `SUMMARY:${icsText(e.summary)}`);
    if (e.rrule) lines.push(`RRULE:${e.rrule}`);
    if (e.location) lines.push(`LOCATION:${icsText(e.location)}`);
    if (e.description) lines.push(`DESCRIPTION:${icsText(e.description)}`);
    lines.push("TRANSP:TRANSPARENT", "END:VEVENT");
  }
  lines.push("END:VCALENDAR");
  return lines.map(fold).join("\r\n") + "\r\n";
}
