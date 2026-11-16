import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { dataOwnerOf, isAdmin } from "@/lib/auth";
import { isFeedToken } from "@/lib/calendarFeedCore";
import { buildFeed, hashFeedToken } from "@/lib/calendarFeed";
import { getDisplayPrefs } from "@/lib/preferences";

export const runtime = "nodejs";

// GET /api/calendar/feed/<token>.ics: the private feed Google Calendar or an iPhone subscribes to (ADR 0022). No
// session: the 32-character random token in the address is the key, found only by its SHA-256. Any wrong, old or
// turned-off link, or an account that's no longer an active admin, gets the same 404. Vercel's CDN keeps a good answer
// for up to an hour (s-maxage; the address is the secret, so sharing the cached copy shares nothing new), so the
// database wakes at most once an hour per link however often a phone asks; a link turned off or replaced, or an
// account deactivated, can still be served from that copy for up to an hour (ADR 0022).
type Ctx = { params: Promise<{ token: string }> };
const notFound = () => NextResponse.json({ error: "Not found" }, { status: 404, headers: { "Cache-Control": "no-store" } });

export async function GET(_request: Request, { params }: Ctx) {
  const token = (await params).token.replace(/\.ics$/, "");
  if (!isFeedToken(token)) return notFound();
  const feed = await prisma.calendarFeed.findUnique({ where: { tokenHash: hashFeedToken(token) }, include: { user: { select: { role: true, isActive: true } } } });
  if (!feed || !feed.user.isActive || !isAdmin(feed.user.role)) return notFound();

  const body = await buildFeed(await dataOwnerOf(feed.userId), feed, await getDisplayPrefs(feed.userId));
  // Noted at most once an hour, so a phone asking often doesn't mean a write each time.
  if (!feed.lastReadAt || Date.now() - feed.lastReadAt.getTime() > 3600000) {
    await prisma.calendarFeed.update({ where: { id: feed.id }, data: { lastReadAt: new Date() } }).catch(() => null);
  }
  return new Response(body, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'inline; filename="sarvix-core.ics"',
      "Cache-Control": "public, max-age=0, s-maxage=3600",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}
