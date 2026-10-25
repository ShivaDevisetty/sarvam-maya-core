// Trips = a lifetime bucket list. Shared by the page, the map and the API.

import { dateLocale } from "./displayState";
export type TripStatus = "dream" | "planned" | "visited";
export const STATUSES: TripStatus[] = ["dream", "planned", "visited"];

export type CountryFactsDto = { code: string; name: string; capital: string | null; region: string; subregion: string | null; currencies: string[]; languages: string[]; area: number };

export type TripDto = {
  id: string;
  title: string;
  destination: string;
  country: string | null;
  countryCode: string | null;
  status: TripStatus;
  favorite: boolean;
  category: string | null;
  links: string[];
  startDate: string | null;
  endDate: string | null;
  notes: string | null;
  lat: number | null;
  lng: number | null;
  facts: CountryFactsDto | null; // added by GET from the bundled country data
};

// Pin and pill colours: fixed and distinct in every palette (the accent can be amber, which would match Planned).
export const STATUS: Record<TripStatus, { label: string; pin: string; pill: string; verb: string }> = {
  dream: { label: "Dream", pin: "#0284c7", pill: "bg-sky-100 text-sky-800", verb: "Someday" },
  planned: { label: "Planned", pin: "#f59e0b", pill: "bg-amber-100 text-amber-800", verb: "Planned" },
  visited: { label: "Visited", pin: "#10b981", pill: "bg-emerald-100 text-emerald-800", verb: "Been there" },
};

export const CATEGORIES = ["Nature", "City", "Beach", "Mountains", "Heritage", "Adventure", "Food", "Wonder", "Spiritual"] as const;

export const MAX_LINKS = 10;

// Only plain web links are stored (no javascript: or data: URLs).
export function cleanLink(value: string): string | null {
  const text = value.trim();
  if (!text) return null;
  try {
    const url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`);
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : null;
  } catch {
    return null;
  }
}

// "https://www.youtube.com/watch?v=..." -> "youtube.com"
export const linkLabel = (url: string) => { try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return url; } };

// Plain links, no API key. The destination is URL-encoded.
export function mapLinks(destination: string) {
  const q = encodeURIComponent(destination);
  return {
    google: `https://www.google.com/maps/search/?api=1&query=${q}`,
    osm: `https://www.openstreetmap.org/search?query=${q}`,
    directions: `https://www.google.com/maps/dir/?api=1&destination=${q}`,
  };
}

export const localToday = () => new Date().toLocaleDateString("en-CA");

// "12 Oct 2026" from a date-only ISO string, without timezone drift.
export const formatDay = (iso: string) => new Date(iso).toLocaleDateString(dateLocale(), { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
export const formatRange = (start: string | null, end: string | null) => (!start ? "" : end && end.slice(0, 10) !== start.slice(0, 10) ? `${formatDay(start)} – ${formatDay(end)}` : formatDay(start));
