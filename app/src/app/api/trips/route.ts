import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions, canAccessModule, dataOwnerOf } from "@/lib/auth";
import { geocode } from "@/lib/geocode";
import { prisma } from "@/lib/prisma";

async function getTripUser(needsWrite = false) {
  const session = await getServerSession(authOptions);
  if (!session?.user) return { error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };

  const userId = (session.user as any).id as string;
  const role = (session.user as any).role;

  const allowed = await canAccessModule(userId, role, "TRAVEL", needsWrite);
  if (!allowed) return { error: NextResponse.json({ error: "Forbidden" }, { status: 403 }) };
  return { userId: await dataOwnerOf(userId), actorId: userId, role };
}

const bad = (message: string) => NextResponse.json({ error: message }, { status: 400 });

const trimmed = (value: unknown, max: number) => {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value !== "string") return undefined;
  const text = value.trim();
  return text.length > max ? undefined : text || null;
};

// "YYYY-MM-DD" -> Date at UTC midnight; undefined when invalid, null when empty
const day = (value: unknown) => {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date;
};

// GET /api/trips - this user's trips, soonest start first (the page groups them by status)
export async function GET() {
  const auth = await getTripUser();
  if (auth.error) return auth.error;

  const trips = await prisma.trip.findMany({ where: { userId: auth.userId }, orderBy: { startDate: "asc" }, take: 500 });
  // Lets the page hide Add/Edit/Delete for a read-only user instead of failing on save.
  const canWrite = await canAccessModule(auth.actorId!, auth.role, "TRAVEL", true);
  return NextResponse.json(trips, { headers: { "X-Can-Write": canWrite ? "1" : "0" } });
}

// POST /api/trips - add a trip; looks the destination up once and stores the coordinates
export async function POST(req: NextRequest) {
  const auth = await getTripUser(true);
  if (auth.error) return auth.error;
  const userId = auth.userId!;

  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") return bad("Invalid request");

  const destination = trimmed(body.destination, 120);
  if (!destination) return bad("Destination is required (120 characters max)");
  const title = trimmed(body.title, 120);
  if (title === undefined) return bad("Trip name must be 120 characters or fewer");
  let country = trimmed(body.country, 80);
  if (country === undefined) return bad("Country must be 80 characters or fewer");
  const notes = trimmed(body.notes, 300);
  if (notes === undefined) return bad("Notes must be 300 characters or fewer");
  const startDate = day(body.startDate);
  const endDate = day(body.endDate);
  if (!startDate) return bad("Start date is required");
  if (endDate === undefined) return bad("End date is not valid");
  if (endDate && endDate < startDate) return bad("End date cannot be earlier than the start date");

  const place = await geocode(country ? `${destination}, ${country}` : destination);
  if (!country && place?.country) country = place.country;

  const trip = await prisma.trip.create({ data: { userId, title: title ?? destination, destination, country, startDate, endDate, notes, lat: place?.lat ?? null, lng: place?.lng ?? null, geocodedFor: place ? destination : null } });
  await prisma.activityLog.create({ data: { userId, module: "TRAVEL", action: "created", entityId: trip.id, summary: `Added trip ${trip.title}` } });
  return NextResponse.json(trip, { status: 201 });
}

// PATCH /api/trips - update by id. The place is only looked up again when the destination text changed
// or the pin is missing and { retryLocation: true } is sent.
export async function PATCH(req: NextRequest) {
  const auth = await getTripUser(true);
  if (auth.error) return auth.error;
  const userId = auth.userId!;

  const body = await req.json().catch(() => null);
  if (!body || typeof body.id !== "string") return bad("id is required");

  const existing = await prisma.trip.findFirst({ where: { id: body.id, userId } });
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const destination = "destination" in body ? trimmed(body.destination, 120) : existing.destination;
  if (!destination) return bad("Destination is required (120 characters max)");
  const title = "title" in body ? trimmed(body.title, 120) : existing.title;
  if (title === undefined) return bad("Trip name must be 120 characters or fewer");
  let country = "country" in body ? trimmed(body.country, 80) : existing.country;
  if (country === undefined) return bad("Country must be 80 characters or fewer");
  const notes = "notes" in body ? trimmed(body.notes, 300) : existing.notes;
  if (notes === undefined) return bad("Notes must be 300 characters or fewer");
  const startDate = "startDate" in body ? day(body.startDate) : existing.startDate;
  const endDate = "endDate" in body ? day(body.endDate) : existing.endDate;
  if (!startDate) return bad("Start date is required");
  if (endDate === undefined) return bad("End date is not valid");
  if (endDate && endDate < startDate) return bad("End date cannot be earlier than the start date");

  let { lat, lng, geocodedFor } = existing;
  const moved = destination !== existing.geocodedFor;
  if (moved || (body.retryLocation === true && lat === null)) {
    const place = await geocode(country ? `${destination}, ${country}` : destination);
    lat = place?.lat ?? null; lng = place?.lng ?? null; geocodedFor = place ? destination : null;
    if (!country && place?.country) country = place.country;
  }

  const trip = await prisma.trip.update({ where: { id: existing.id }, data: { title: title ?? destination, destination, country, startDate, endDate, notes, lat, lng, geocodedFor } });
  await prisma.activityLog.create({ data: { userId, module: "TRAVEL", action: "updated", entityId: trip.id, summary: `Updated trip ${trip.title}` } });
  return NextResponse.json(trip);
}

// DELETE /api/trips?id=...
export async function DELETE(req: NextRequest) {
  const auth = await getTripUser(true);
  if (auth.error) return auth.error;
  const userId = auth.userId!;

  const id = req.nextUrl.searchParams.get("id");
  if (!id) return bad("id is required");

  const existing = await prisma.trip.findFirst({ where: { id, userId } });
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });

  await prisma.trip.delete({ where: { id } });
  await prisma.activityLog.create({ data: { userId, module: "TRAVEL", action: "deleted", entityId: id, summary: `Deleted trip ${existing.title}` } });
  return NextResponse.json({ ok: true });
}
