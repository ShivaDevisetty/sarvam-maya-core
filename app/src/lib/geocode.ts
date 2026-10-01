// Nominatim (OpenStreetMap) lookup, called from the server only. Policy: identify the app, about 1 request a second,
// cache results (the trip row stores lat/lng, so a place is never looked up twice). See docs/free-resources.md.
const USER_AGENT = process.env.NOMINATIM_USER_AGENT || "pi-dashboard-personal";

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
export async function reverseGeocode(lat: number, lng: number): Promise<Place | null> {
  const hit = await nominatim(`reverse?format=jsonv2&zoom=10&addressdetails=1&lat=${lat}&lon=${lng}`);
  const place = hit && !hit.error ? toPlace(hit) : null;
  return place ? { ...place, lat, lng } : null; // keep the exact spot that was clicked
}
