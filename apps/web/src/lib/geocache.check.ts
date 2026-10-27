import assert from "node:assert/strict";

// Check normalization logic for geocache queries
function normalizeQuery(raw: string): string {
  return raw.trim().toLowerCase();
}

assert.equal(normalizeQuery("  Tokyo  "), "tokyo");
assert.equal(normalizeQuery("Yosemite National Park"), "yosemite national park");
assert.equal(normalizeQuery("  PARIS, FRANCE  "), "paris, france");
assert.equal(normalizeQuery("   "), "");

// Check parsing of Nominatim response
interface RawHit {
  display_name?: string;
  lat?: string;
  lon?: string;
  address?: {
    country?: string;
  };
}

function parseHit(hit: RawHit, fallbackQuery: string) {
  return {
    displayName: hit.display_name ?? fallbackQuery,
    latitude: hit.lat ? parseFloat(hit.lat) : null,
    longitude: hit.lon ? parseFloat(hit.lon) : null,
    country: hit.address?.country ?? null,
  };
}

const mockHit: RawHit = {
  display_name: "Tokyo, Japan",
  lat: "35.6764",
  lon: "139.6500",
  address: { country: "Japan" },
};

const parsed = parseHit(mockHit, "tokyo");
assert.equal(parsed.displayName, "Tokyo, Japan");
assert.equal(parsed.latitude, 35.6764);
assert.equal(parsed.longitude, 139.65);
assert.equal(parsed.country, "Japan");

console.log("All geocache check assertions passed cleanly!");
