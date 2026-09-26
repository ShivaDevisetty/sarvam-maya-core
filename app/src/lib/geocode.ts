// Nominatim (OpenStreetMap) lookup, called from the server only. Policy: identify the app, about 1 request a second,
// cache results (the trip row stores lat/lng, so a place is never looked up twice). See docs/free-resources.md.
const USER_AGENT = process.env.NOMINATIM_USER_AGENT || "pi-dashboard-personal";

// ponytail: spacing is per server process; fine for one person saving trips by hand.
let lastCall = 0;

export async function geocode(query: string): Promise<{ lat: number; lng: number; country: string | null } | null> {
  const wait = lastCall + 1100 - Date.now();
  if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
  lastCall = Date.now();

  try {
    const response = await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&addressdetails=1&q=${encodeURIComponent(query)}`, {
      headers: { "User-Agent": USER_AGENT, "Accept-Language": "en" },
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) return null;
    const [hit] = await response.json();
    const lat = Number(hit?.lat);
    const lng = Number(hit?.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
    return { lat, lng, country: typeof hit.address?.country === "string" ? hit.address.country : null };
  } catch {
    return null; // offline, timed out or blocked: the trip still saves, just without a pin
  }
}
