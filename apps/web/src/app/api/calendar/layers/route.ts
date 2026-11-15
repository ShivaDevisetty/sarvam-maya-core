import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions, dataOwnerOf, isAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { taskRange } from "@/lib/calendarTasks";
import { dayOf, EXPIRY_NOTICE_DAYS, monthsOf, plusDays, repeats, touches, yearly, type LayerItem } from "@/lib/calendarLayers";
import { searchHref } from "@/lib/searchCore";

// GET /api/calendar/layers?from=YYYY-MM-DD&to=YYYY-MM-DD (to excluded, at most 62 days): the data owner's dated things
// from other modules, as Calendar layers. Read, never copied. Admin only, like Calendar. Each item carries its title, day,
// amount for money, and a link to the record; never ID numbers, notes, phone numbers or emails.
export async function GET(request: Request) {
  const user = (await getServerSession(authOptions))?.user as { id?: string; role?: string } | undefined;
  if (!user?.id || !isAdmin(user.role)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const userId = await dataOwnerOf(user.id);
  const { searchParams } = new URL(request.url);
  const range = taskRange(searchParams.get("from"), searchParams.get("to"));
  if (!range) return NextResponse.json({ error: "from and to must be dates (YYYY-MM-DD), to after from, at most 62 days apart" }, { status: 400 });
  const from = dayOf(range.from), to = dayOf(range.to);

  const [bills, subscriptions, contacts, trips, ids] = await Promise.all([
    // Recurring bills repeat monthly from their due date (the owner's choice, 2026-11-15); one-off bills show once.
    prisma.bill.findMany({ where: { userId, dueDate: { lt: range.to }, OR: [{ recurring: true }, { dueDate: { gte: range.from } }] }, select: { id: true, name: true, amount: true, currency: true, dueDate: true, recurring: true, paid: true } }),
    prisma.subscription.findMany({ where: { userId, active: true, OR: [{ nextRenewal: { lt: range.to } }, { nextBillingDate: { lt: range.to } }] }, select: { id: true, name: true, amount: true, currency: true, billingCycle: true, autoRenew: true, nextRenewal: true, nextBillingDate: true } }),
    // Only contacts whose birthday or anniversary falls in a month the range touches (at most three).
    prisma.$queryRaw<{ id: string; name: string; birthday: Date | null; anniversary: Date | null }[]>`
      SELECT id, name, birthday, anniversary FROM contacts
      WHERE "userId" = ${userId} AND (EXTRACT(MONTH FROM birthday)::int = ANY(${monthsOf(from, to)}) OR EXTRACT(MONTH FROM anniversary)::int = ANY(${monthsOf(from, to)}))`,
    // Trips that could touch the range: started before its end, and ending (or starting) on or after its start.
    prisma.trip.findMany({ where: { userId, status: { in: ["planned", "visited"] }, startDate: { not: null }, OR: [{ startDate: { gte: range.from, lt: range.to } }, { endDate: { gte: range.from } }] }, select: { id: true, title: true, destination: true, status: true, startDate: true, endDate: true } }),
    prisma.identityRecord.findMany({ where: { userId, expiryKind: "date", expiryDate: { gte: range.from, lt: new Date(range.to.getTime() + EXPIRY_NOTICE_DAYS * 86400000) } }, select: { id: true, identityType: true, expiryDate: true } }),
  ]);

  const items: LayerItem[] = [];
  for (const b of bills) {
    const due = dayOf(b.dueDate);
    const days = b.recurring ? repeats(due, "monthly", from, to) : due >= from && due < to ? [due] : [];
    for (const day of days) {
      items.push({ id: `bill-${b.id}-${day}`, source: "bills", title: b.name, day, amount: Number(b.amount), currency: b.currency,
        note: day === due && b.paid ? "Paid" : b.recurring ? "Monthly" : undefined, href: searchHref.upcoming(b.id) });
    }
  }
  for (const s of subscriptions) {
    const next = s.nextRenewal ?? s.nextBillingDate;
    if (!next) continue;
    // A subscription that doesn't renew by itself shows its next date only, not the cycles after it.
    const anchor = dayOf(next);
    for (const day of s.autoRenew ? repeats(anchor, s.billingCycle, from, to) : anchor >= from && anchor < to ? [anchor] : []) {
      items.push({ id: `renewal-${s.id}-${day}`, source: "renewals", title: s.name, day, amount: Number(s.amount), currency: s.currency, note: `Renews ${s.billingCycle.toLowerCase()}`, href: searchHref.upcoming(s.id) });
    }
  }
  for (const c of contacts) {
    for (const [date, kind, title] of [[c.birthday, "birthday", `${c.name}'s birthday`], [c.anniversary, "anniversary", `${c.name}'s anniversary`]] as const) {
      if (!date) continue;
      for (const day of yearly(dayOf(date), from, to)) items.push({ id: `${kind}-${c.id}-${day}`, source: "birthdays", kind, title, day, href: searchHref.contact(c.id) });
    }
  }
  for (const t of trips) {
    // Dates saved the wrong way round still cover the days between them.
    const a = dayOf(t.startDate!), b = t.endDate ? dayOf(t.endDate) : a;
    const start = a <= b ? a : b, end = a <= b ? b : a;
    if (touches(start, end, from, to)) items.push({ id: `trip-${t.id}`, source: "trips", title: t.title, day: start, endDay: end, note: t.destination !== t.title ? t.destination : undefined, href: searchHref.trip(t.id) });
  }
  for (const r of ids) {
    const expires = dayOf(r.expiryDate!), soon = plusDays(expires, -EXPIRY_NOTICE_DAYS);
    if (expires >= from && expires < to) items.push({ id: `id-${r.id}`, source: "ids", kind: "expiry", title: `${r.identityType} expires`, day: expires, href: "/identity" });
    if (soon >= from && soon < to) items.push({ id: `id-soon-${r.id}`, source: "ids", kind: "expiry-soon", title: `${r.identityType} expires in ${EXPIRY_NOTICE_DAYS} days`, day: soon, href: "/identity" });
  }
  return NextResponse.json({ items });
}
