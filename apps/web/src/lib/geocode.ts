import { prisma } from "@/lib/prisma";

// Nominatim (OpenStreetMap) lookup, called from the server only. Policy: identify the app, about 1 request a second,
// cache results in PostgreSQL geocache table (so coordinates are never looked up twice). See docs/free-resources.md.
const USER_AGENT = process.env.NOMINATIM_USER_AGENT || "sarvam-maya-core";

export type Place = { lat: number; lng: number; name: string | null; country: string | null; countryCode: string | null };

// ponytail: spacing is per server process; fine for one person saving places by hand.
let lastCall = 0;

async function nominatim(pathAndQuery: string): Promise<any | null> {
  const wait = lastCall + 1100 - Date.now();
  if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
  lastCall = Date.now();
  try {
    const response = await fetch(`https://nominatim.openstreetmap.org/${pathAndQuery}`, { headers: { "User-Agent": USER_AGENT, "Accept-Language": "en" }, signal: AbortSignal.timeout(5000) });
    return response.ok ? await response.json() : null;
  } catch {
    return null; // offline, timed out or blocked: the place still saves, just without a pin
  }
}

function toPlace(hit: any): Place | null {
  const lat = Number(hit?.lat);
  const lng = Number(hit?.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  const a = hit.address ?? {};
  const name = a.city ?? a.town ?? a.village ?? a.tourism ?? a.natural ?? a.county ?? a.state ?? hit.name ?? null;
  return { lat, lng, name: typeof name === "string" ? name : null, country: typeof a.country === "string" ? a.country : null, countryCode: typeof a.country_code === "string" ? a.country_code.toUpperCase() : null };
}

export async function geocode(query: string): Promise<Place | null> {
  const hits = await nominatim(`search?format=jsonv2&limit=1&addressdetails=1&q=${encodeURIComponent(query)}`);
  return Array.isArray(hits) ? toPlace(hits[0]) : null;
}

// Map click -> the nearest named place (town or natural feature), for pre-filling the add form.
// Uses PostgreSQL geocache first to prevent Nominatim rate-limits.
export async function reverseGeocode(lat: number, lng: number): Promise<Place | null> {
  const latRounded = Math.round(lat * 1000) / 1000;
  const lngRounded = Math.round(lng * 1000) / 1000;
  try {
    const cached = await prisma.geocache.findFirst({ where: { latRounded, lngRounded } });
    if (cached) {
      return { lat, lng, name: cached.displayName, country: null, countryCode: null };
    }
  } catch {
    // Continue if DB unavailable
  }

  const hit = await nominatim(`reverse?format=jsonv2&zoom=10&addressdetails=1&lat=${lat}&lon=${lng}`);
  const place = hit && !hit.error ? toPlace(hit) : null;
  if (place?.name) {
    prisma.geocache.create({
      data: { latRounded, lngRounded, displayName: place.name },
    }).catch(() => undefined);
  }
  return place ? { ...place, lat, lng } : null; // keep the exact spot that was clicked
}
