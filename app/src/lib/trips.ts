export type TripStatus = "planned" | "upcoming" | "completed";

export type TripDto = {
  id: string;
  title: string;
  destination: string;
  country: string | null;
  startDate: string;
  endDate: string | null;
  notes: string | null;
  lat: number | null;
  lng: number | null;
};

export const UPCOMING_DAYS = 30;

export const STATUS: Record<TripStatus, { label: string; pill: string; pin: string }> = {
  planned: { label: "Planned", pill: "bg-amber-100 text-amber-800", pin: "#f59e0b" },
  upcoming: { label: "Upcoming", pill: "bg-blue-100 text-blue-800", pin: "#3b82f6" },
  completed: { label: "Completed", pill: "bg-surface-muted text-gray-600", pin: "#9ca3af" },
};

// Calculated from the dates, never stored. `today` is the viewer's local date as YYYY-MM-DD.
// Completed: it ended before today. Upcoming: it starts within 30 days (or is under way). Planned: further out.
export function tripStatus(startDate: string, endDate: string | null, today: string): TripStatus {
  const start = startDate.slice(0, 10);
  if ((endDate ?? startDate).slice(0, 10) < today) return "completed";
  const days = (Date.parse(start) - Date.parse(today)) / 86400000;
  return days <= UPCOMING_DAYS ? "upcoming" : "planned";
}

export const localToday = () => new Date().toLocaleDateString("en-CA");

// Plain links, no API key. The destination is URL-encoded.
export function mapLinks(destination: string) {
  const q = encodeURIComponent(destination);
  return {
    google: `https://www.google.com/maps/search/?api=1&query=${q}`,
    osm: `https://www.openstreetmap.org/search?query=${q}`,
    directions: `https://www.google.com/maps/dir/?api=1&destination=${q}`,
  };
}

// "12 Oct 2026" from a date-only ISO string, without timezone drift.
export const formatDay = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

export const formatRange = (start: string, end: string | null) => (end && end.slice(0, 10) !== start.slice(0, 10) ? `${formatDay(start)} – ${formatDay(end)}` : formatDay(start));
