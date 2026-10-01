import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions, canAccessModule, dataOwnerOf } from "@/lib/auth";
import { countryFacts, findCountryCode } from "@/lib/countries";
import { geocode } from "@/lib/geocode";
import { prisma } from "@/lib/prisma";
import { CATEGORIES, cleanLink, MAX_LINKS, STATUSES, type TripStatus } from "@/lib/trips";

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

const coord = (value: unknown, limit: number) => (typeof value === "number" && Number.isFinite(value) && Math.abs(value) <= limit ? value : null);

type Fields = { title: string | null; destination: string; country: string | null; status: TripStatus; favorite: boolean; category: string | null; links: string[]; startDate: Date | null; endDate: Date | null; notes: string | null };

// Validates a create/update body. `base` fills in the fields a PATCH leaves out.
function readFields(body: Record<string, unknown>, base?: Fields): Fields | string {
  const has = (key: string) => !base || key in body;
  const destination = has("destination") ? trimmed(body.destination, 120) : base!.destination;
  if (!destination) return "Place is required (120 characters max)";
  const title = has("title") ? trimmed(body.title, 120) : base!.title;
  if (title === undefined) return "Name must be 120 characters or fewer";
  const country = has("country") ? trimmed(body.country, 80) : base!.country;
  if (country === undefined) return "Country must be 80 characters or fewer";
  const notes = has("notes") ? trimmed(body.notes, 1000) : base!.notes;
  if (notes === undefined) return "Notes must be 1000 characters or fewer";
  const status = has("status") ? body.status ?? "dream" : base!.status;
  if (!STATUSES.includes(status as TripStatus)) return "Status must be dream, planned or visited";
  const category = has("category") ? trimmed(body.category, 40) : base!.category;
  if (category === undefined || (category !== null && !(CATEGORIES as readonly string[]).includes(category))) return "Unknown category";
  const favorite = has("favorite") ? body.favorite === true : base!.favorite;
  let links = base?.links ?? [];
  if (has("links")) {
    const raw = body.links ?? [];
    if (!Array.isArray(raw) || raw.length > MAX_LINKS) return `Up to ${MAX_LINKS} links`;
    const typed = raw.filter((link) => typeof link === "string" && link.trim()) as string[];
    const cleaned = typed.map((link) => (link.length <= 500 ? cleanLink(link) : null));
    if (cleaned.includes(null)) return "Links must be web addresses (http or https)";
    links = [...new Set(cleaned as string[])];
  }
  const startDate = has("startDate") ? day(body.startDate) : base!.startDate;
  const endDate = has("endDate") ? day(body.endDate) : base!.endDate;
  if (startDate === undefined || endDate === undefined) return "Dates must be valid";
  if (endDate && !startDate) return "Add a start date before an end date";
  if (startDate && endDate && endDate < startDate) return "End date cannot be earlier than the start date";
  return { title, destination, country, status: status as TripStatus, favorite, category, links, startDate, endDate, notes };
}

// GET /api/trips - the whole bucket list, each with its country facts (bundled dataset, no API call)
export async function GET() {
  const auth = await getTripUser();
  if (auth.error) return auth.error;

  const trips = await prisma.trip.findMany({ where: { userId: auth.userId }, orderBy: [{ favorite: "desc" }, { destination: "asc" }], take: 1000 });
  // Lets the page hide Add/Edit/Delete for a read-only user instead of failing on save.
  const canWrite = await canAccessModule(auth.actorId!, auth.role, "TRAVEL", true);
  // Older rows typed by hand ("portugal") have no code yet: derive it from the country name for the flag and facts.
  const withFacts = trips.map((trip) => { const facts = countryFacts(trip.countryCode ?? findCountryCode(trip.country)); return { ...trip, countryCode: trip.countryCode ?? facts?.code ?? null, facts }; });
  return NextResponse.json(withFacts, { headers: { "X-Can-Write": canWrite ? "1" : "0" } });
}

// POST /api/trips - add a place. A map click sends lat/lng (and the looked-up country), so there is no second lookup.
export async function POST(req: NextRequest) {
  const auth = await getTripUser(true);
  if (auth.error) return auth.error;
  const userId = auth.userId!;

  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") return bad("Invalid request");
  const fields = readFields(body);
  if (typeof fields === "string") return bad(fields);

  const lat = coord(body.lat, 90), lng = coord(body.lng, 180);
  const clicked = lat !== null && lng !== null;
  const place = clicked ? null : await geocode(fields.country ? `${fields.destination}, ${fields.country}` : fields.destination);
  const country = fields.country ?? place?.country ?? null;
  const countryCode = findCountryCode(typeof body.countryCode === "string" ? body.countryCode : null) ?? place?.countryCode ?? findCountryCode(country);
  const pin = clicked ? { lat, lng } : place ? { lat: place.lat, lng: place.lng } : null;

  const trip = await prisma.trip.create({ data: { userId, ...fields, title: fields.title ?? fields.destination, country, countryCode, lat: pin?.lat ?? null, lng: pin?.lng ?? null, geocodedFor: pin ? fields.destination : null } });
  await prisma.activityLog.create({ data: { userId, module: "TRAVEL", action: "created", entityId: trip.id, summary: `Added ${trip.title} to the bucket list` } });
  return NextResponse.json(trip, { status: 201 });
}

// PATCH /api/trips - update by id; send only what changed. The place is looked up again only when its text
// changed, or the pin is missing and { retryLocation: true } is sent.
export async function PATCH(req: NextRequest) {
  const auth = await getTripUser(true);
  if (auth.error) return auth.error;
  const userId = auth.userId!;

  const body = await req.json().catch(() => null);
  if (!body || typeof body.id !== "string") return bad("id is required");

  const existing = await prisma.trip.findFirst({ where: { id: body.id, userId } });
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const fields = readFields(body, { ...existing, status: existing.status as TripStatus });
  if (typeof fields === "string") return bad(fields);

  let { lat, lng, geocodedFor, countryCode } = existing;
  let country = fields.country;
  if (fields.destination !== existing.geocodedFor || (body.retryLocation === true && lat === null)) {
    const place = await geocode(country ? `${fields.destination}, ${country}` : fields.destination);
    lat = place?.lat ?? null; lng = place?.lng ?? null; geocodedFor = place ? fields.destination : null;
    if (!country && place?.country) country = place.country;
    countryCode = place?.countryCode ?? countryCode;
  }
  if ("country" in body) countryCode = findCountryCode(country) ?? countryCode;

  const trip = await prisma.trip.update({ where: { id: existing.id }, data: { ...fields, title: fields.title ?? fields.destination, country, countryCode, lat, lng, geocodedFor } });
  await prisma.activityLog.create({ data: { userId, module: "TRAVEL", action: "updated", entityId: trip.id, summary: `Updated ${trip.title}` } });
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
  await prisma.activityLog.create({ data: { userId, module: "TRAVEL", action: "deleted", entityId: id, summary: `Removed ${existing.title} from the bucket list` } });
  return NextResponse.json({ ok: true });
}
