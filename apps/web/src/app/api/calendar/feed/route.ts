import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions, isAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { feedLayers, feedTimeZone } from "@/lib/calendarFeedCore";
import { feedOf, feedUrl, rotateFeed } from "@/lib/calendarFeed";

// Calendar's private feed link (ADR 0022), for the signed-in admin's own account. Admin only, like Calendar.
//   GET    -> { feed: null } or { feed: { url, layers, amounts, createdAt, lastReadAt } }
//   POST   { timeZone? } -> the same, with a new link; any old link stops working
//   PATCH  { layers?: [...], amounts?: boolean, timeZone? } -> the same
//   DELETE -> { feed: null }: the link stops working
async function admin() {
  const user = (await getServerSession(authOptions))?.user as { id?: string; role?: string } | undefined;
  return user?.id && isAdmin(user.role) ? user.id : null;
}
const unauthorized = () => NextResponse.json({ error: "Unauthorized" }, { status: 401 });
const shape = (origin: string, f: { tokenEnc: string; layers: string[]; amounts: boolean; createdAt: Date; lastReadAt: Date | null }) => ({
  feed: { url: feedUrl(origin, f.tokenEnc), layers: f.layers, amounts: f.amounts, createdAt: f.createdAt, lastReadAt: f.lastReadAt },
});

export async function GET(request: Request) {
  const userId = await admin();
  if (!userId) return unauthorized();
  const feed = await feedOf(userId);
  return NextResponse.json(feed ? shape(new URL(request.url).origin, feed) : { feed: null });
}

export async function POST(request: Request) {
  const userId = await admin();
  if (!userId) return unauthorized();
  const body = await request.json().catch(() => ({}));
  // Two requests at once (two tabs) race on the account's one row: the loser tries once more.
  const zone = feedTimeZone(body?.timeZone);
  const feed = await rotateFeed(userId, zone).catch((error) => (error?.code === "P2002" ? rotateFeed(userId, zone) : Promise.reject(error)));
  return NextResponse.json(shape(new URL(request.url).origin, feed));
}

export async function PATCH(request: Request) {
  const userId = await admin();
  if (!userId) return unauthorized();
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") return NextResponse.json({ error: "Send the calendars to include" }, { status: 400 });
  const layers = body.layers === undefined ? undefined : feedLayers(body.layers);
  if (layers === null) return NextResponse.json({ error: "Pick from events, tasks, bills, renewals, birthdays, trips and ids" }, { status: 400 });
  if (body.amounts !== undefined && typeof body.amounts !== "boolean") return NextResponse.json({ error: "amounts is true or false" }, { status: 400 });
  const timeZone = feedTimeZone(body.timeZone);
  const updated = await prisma.calendarFeed.updateMany({ where: { userId }, data: { ...(layers ? { layers } : {}), ...(body.amounts !== undefined ? { amounts: body.amounts } : {}), ...(timeZone ? { timeZone } : {}) } });
  const feed = updated.count ? await feedOf(userId) : null; // turned off meanwhile (another tab): nothing to change
  if (!feed) return NextResponse.json({ error: "Make a link first" }, { status: 404 });
  return NextResponse.json(shape(new URL(request.url).origin, feed));
}

export async function DELETE() {
  const userId = await admin();
  if (!userId) return unauthorized();
  await prisma.calendarFeed.deleteMany({ where: { userId } });
  return NextResponse.json({ feed: null });
}
