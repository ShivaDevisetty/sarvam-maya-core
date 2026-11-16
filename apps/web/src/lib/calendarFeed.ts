import { createHash, randomBytes } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { decryptField, encryptField } from "@/lib/fieldCrypto";
import { layerItems } from "@/lib/calendarLayersServer";
import { SOURCE_LABEL } from "@/lib/calendarLayers";
import { formatAmount, type DisplayPrefs } from "@/lib/display";
import { getCurrencySymbol } from "@/lib/currencies";
import { buildIcs, dayIn, FEED_FUTURE_DAYS, FEED_PAST_DAYS, nextDay, RRULE, type FeedEvent, type FeedLayer } from "@/lib/calendarFeedCore";

// Calendar's private feed (ADR 0022). The link's token is random; only its SHA-256 finds the feed, and the token itself
// is sealed (fieldCrypto) so Settings can show the link again. Holidays stay out (Google and the iPhone have their own),
// and so do notes, participants, finished tasks and, unless asked, amounts.
export const newFeedToken = () => randomBytes(24).toString("base64url");
export const hashFeedToken = (token: string) => createHash("sha256").update(token).digest("hex");
export const feedUrl = (origin: string, tokenEnc: string) => `${origin}/api/calendar/feed/${decryptField(tokenEnc)}.ics`;

const TASK_MINUTES = 30;
// In the account's number format (Settings › Preferences), as its own screens show money.
const money = (amount: number, currency: string | undefined, prefs: Pick<DisplayPrefs, "numberFormat">) =>
  formatAmount(amount, getCurrencySymbol(currency || "USD"), { numberFormat: prefs.numberFormat, shortNumbers: false }, { currency: currency || "USD" });

export async function buildFeed(ownerId: string, feed: { layers: string[]; amounts: boolean; timeZone: string }, prefs: Pick<DisplayPrefs, "numberFormat">, now = new Date()): Promise<string> {
  const on = new Set(feed.layers as FeedLayer[]);
  const today = new Date(`${now.toISOString().slice(0, 10)}T00:00:00Z`);
  const from = new Date(today.getTime() - FEED_PAST_DAYS * 86400000), to = new Date(today.getTime() + FEED_FUTURE_DAYS * 86400000);
  const out: FeedEvent[] = [];
  const layerKinds = (["bills", "renewals", "birthdays", "trips", "ids"] as const).filter((l) => on.has(l));
  // The three reads don't depend on each other.
  const [events, tasks, layers] = await Promise.all([
    // As the Calendar page reads them: the owner's events and shared ones; a repeating event from whenever it started.
    on.has("events") ? prisma.calendarEvent.findMany({
      where: { AND: [{ OR: [{ userId: ownerId }, { shared: true }] }, { startsAt: { lt: to } }, { OR: [{ repeatRule: { not: "none" } }, { startsAt: { gte: from } }] }] },
      select: { id: true, title: true, startsAt: true, endsAt: true, allDay: true, location: true, repeatRule: true },
    }) : [],
    // Unfinished tasks with a due day: at their time if they have one, otherwise all day.
    on.has("tasks") ? prisma.task.findMany({ where: { userId: ownerId, completed: false, dueDate: { gte: from, lt: to } }, select: { id: true, title: true, list: true, dueDate: true, reminderAt: true } }) : [],
    layerKinds.length ? layerItems(ownerId, { from, to }) : [],
  ]);

  {
    for (const e of events) {
      const end = e.endsAt && e.endsAt > e.startsAt ? e.endsAt : null;
      out.push({
        uid: `event-${e.id}@sarvix`, summary: e.title, location: e.location, rrule: RRULE[e.repeatRule] ?? null,
        ...(e.allDay
          ? { start: { date: dayIn(e.startsAt, feed.timeZone) }, end: { date: nextDay(dayIn(end ?? e.startsAt, feed.timeZone)) } }
          : { start: { at: e.startsAt }, end: { at: end ?? new Date(e.startsAt.getTime() + 3600000) } }),
      });
    }
  }
  {
    for (const t of tasks) {
      const day = t.dueDate!.toISOString().slice(0, 10);
      out.push({
        uid: `task-${t.id}@sarvix`, summary: t.title, description: `To-Do · ${t.list}`,
        ...(t.reminderAt ? { start: { at: t.reminderAt }, end: { at: new Date(t.reminderAt.getTime() + TASK_MINUTES * 60000) } } : { start: { date: day }, end: { date: nextDay(day) } }),
      });
    }
  }
  {
    for (const item of layers) {
      if (!(layerKinds as readonly string[]).includes(item.source)) continue;
      const amount = feed.amounts && item.amount !== undefined ? ` · ${money(item.amount, item.currency, prefs)}` : "";
      out.push({
        uid: `${item.id}@sarvix`, summary: `${item.title}${amount}`, description: [SOURCE_LABEL[item.source], item.note].filter(Boolean).join(" · "),
        start: { date: item.day }, end: { date: nextDay(item.endDay ?? item.day) },
      });
    }
  }
  return buildIcs(out, now);
}

// The signed-in account's feed, if it has one.
export const feedOf = (userId: string) => prisma.calendarFeed.findUnique({ where: { userId } });

// A new link (or a new one in place of the old, which stops working at once).
export async function rotateFeed(userId: string, timeZone: string | null) {
  const token = newFeedToken();
  const data = { tokenHash: hashFeedToken(token), tokenEnc: encryptField(token), ...(timeZone ? { timeZone } : {}) };
  return prisma.calendarFeed.upsert({ where: { userId }, create: { userId, ...data }, update: data });
}
