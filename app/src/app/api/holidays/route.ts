import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions, canAccessModule } from "@/lib/auth";
import { parseIcsHolidays, type Holiday } from "@/lib/calendar";

// Holidays for one year, both from free no-key sources in the public-apis list:
//  US: Nager.Date REST API. Nationwide days are "public"; state-only days (global=false) are shown as observances.
//  India: Nager.Date has no India, so Google Calendar's public "Holidays in India" feed (iCal, no key).
// Each source is cached for a day by Next; one failing still returns the other, and `failed` says which.
const DAY = 86400;
const US_URL = (year: number) => `https://date.nager.at/api/v3/PublicHolidays/${year}/US`;
const INDIA_ICS = "https://calendar.google.com/calendar/ical/en.indian%23holiday%40group.v.calendar.google.com/public/basic.ics";

type NagerHoliday = { date: string; localName: string; name: string; global: boolean };

export async function GET(request: Request) {
  const session = await getServerSession(authOptions);
  const user = session?.user as { id: string; role: "ADMIN" | "USER" } | undefined;
  if (!user || !(await canAccessModule(user.id, user.role, "CALENDAR", false))) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const year = Number(new URL(request.url).searchParams.get("year"));
  if (!Number.isInteger(year) || year < 1975 || year > 2100) return NextResponse.json({ error: "Give a year between 1975 and 2100" }, { status: 400 });

  const failed: string[] = [];
  const [us, india] = await Promise.all([
    fetch(US_URL(year), { next: { revalidate: DAY } })
      .then(async (r) => (r.ok ? ((await r.json()) as NagerHoliday[]) : Promise.reject()))
      .then((list) => list.map((h): Holiday => ({ date: h.date, name: h.name, country: "US", kind: h.global ? "public" : "observance" })))
      .catch(() => { failed.push("US"); return [] as Holiday[]; }),
    fetch(INDIA_ICS, { next: { revalidate: DAY } })
      .then(async (r) => (r.ok ? r.text() : Promise.reject()))
      .then((ics) => parseIcsHolidays(ics, "IN").filter((h) => h.date.startsWith(`${year}-`)))
      .catch(() => { failed.push("IN"); return [] as Holiday[]; }),
  ]);
  // Nager lists some days once per group of states (e.g. two "Columbus Day" rows); keep one, public over observance.
  const unique = new Map<string, Holiday>();
  for (const h of [...us, ...india]) { const key = `${h.country}|${h.date}|${h.name}`; if (!unique.has(key) || h.kind === "public") unique.set(key, h); }
  const holidays = [...unique.values()].sort((a, b) => a.date.localeCompare(b.date));
  return NextResponse.json({ holidays, failed }, { headers: { "Cache-Control": "private, max-age=3600" } });
}
