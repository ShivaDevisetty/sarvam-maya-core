// The buddy's outfits as plain data (ids, names, groups, festival dates), shared by the sidebar, Settings and the
// settings API. The drawings live in components/buddy/outfits.tsx, keyed by the same ids. Every outfit can be picked
// at any time; "automatic" rotates the everyday and achievement ones every 5 minutes, and on a festival day wears
// that festival's outfit all day.
export type OutfitGroup = "Everyday" | "Festivals" | "Achievements";
export type OutfitInfo = {
  id: string;
  name: string;
  group: OutfitGroup;
  day?: string; // "MM-DD": a fixed-date festival
  holiday?: RegExp; // or a festival whose date comes from the India holiday feed (/api/holidays)
};

export const OUTFIT_INFO: OutfitInfo[] = [
  { id: "classic", name: "Classic", group: "Everyday" },
  { id: "headphones", name: "Listening to music", group: "Everyday" },
  { id: "party", name: "Party time", group: "Everyday" },
  { id: "glasses", name: "Reading", group: "Everyday" },
  { id: "beanie", name: "Cosy", group: "Everyday" },
  { id: "crown", name: "Royalty", group: "Everyday" },
  { id: "coffee", name: "Coffee break", group: "Everyday" },
  { id: "shades", name: "Too cool", group: "Everyday" },
  { id: "bowtie", name: "Dressed up", group: "Everyday" },
  { id: "flower", name: "Spring", group: "Everyday" },
  { id: "chef", name: "Chef", group: "Everyday" },
  { id: "graduate", name: "Graduate", group: "Everyday" },
  { id: "cowboy", name: "Cowboy", group: "Everyday" },
  { id: "pirate", name: "Pirate", group: "Everyday" },
  { id: "scarf", name: "Winter scarf", group: "Everyday" },
  { id: "cap", name: "Backwards cap", group: "Everyday" },
  { id: "laptop", name: "Working", group: "Everyday" },
  { id: "umbrella", name: "Rainy day", group: "Everyday" },
  { id: "astronaut", name: "Astronaut", group: "Everyday" },
  { id: "detective", name: "Detective", group: "Everyday" },
  { id: "diwali", name: "Diwali", group: "Festivals", holiday: /diwali|deepavali/i },
  { id: "holi", name: "Holi", group: "Festivals", holiday: /^holi$/i },
  { id: "sankranti", name: "Sankranti", group: "Festivals", day: "01-14" },
  { id: "newyear", name: "New Year", group: "Festivals", day: "01-01" },
  { id: "halloween", name: "Halloween", group: "Festivals", day: "10-31" },
  { id: "santa", name: "Christmas", group: "Festivals", day: "12-25" },
  { id: "birthday", name: "Birthday", group: "Festivals" },
  { id: "hardhat", name: "Hard at work", group: "Achievements" },
  { id: "trophy", name: "Champion", group: "Achievements" },
];

export const OUTFIT_IDS = OUTFIT_INFO.map((o) => o.id);
export const ROTATION = OUTFIT_INFO.filter((o) => o.group !== "Festivals"); // what "automatic" cycles through
export const ROTATE_MS = 5 * 60 * 1000;

// The festival outfit for a date, if any. `holidays` = names from the India holiday feed for that date.
export function festivalFor(date: Date, holidays: string[] = []): OutfitInfo | null {
  const md = `${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  return OUTFIT_INFO.find((o) => o.day === md || (o.holiday && holidays.some((h) => o.holiday!.test(h.trim())))) ?? null;
}

// The outfit "automatic" wears now.
export function autoOutfit(now: Date, holidays: string[] = []): OutfitInfo {
  return festivalFor(now, holidays) ?? ROTATION[Math.floor(now.getTime() / ROTATE_MS) % ROTATION.length];
}
