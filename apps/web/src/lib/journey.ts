// My Journey (Plan): what a life milestone can be, the metrics each kind keeps, and the rules the API checks.
// Pure: no @/ imports, so check:journey can run it (journey.check.ts). The Flutter app mirrors these values in
// apps/mobile/lib/models/life_milestone.dart.

export const JOURNEY_FOLDER = "Journey"; // Files › Records › Journey, in the owner's own Drive (ADR 0011)

export type Option = { value: string; label: string };
const opts = (pairs: [string, string][]): Option[] => pairs.map(([value, label]) => ({ value, label }));

export const CATEGORIES = [
  { value: "EDUCATION", label: "Education", subs: opts([["SCHOOL", "School"], ["DEGREE", "Degree"], ["CERTIFICATION", "Certification"], ["COURSE", "Course"]]) },
  { value: "CAREER", label: "Career", subs: opts([["JOB", "Job"], ["PROMOTION", "Promotion"], ["PROJECT", "Project"], ["BUSINESS", "Business"]]) },
  { value: "ASSET_GOAL", label: "Home, car & gold", subs: opts([["HOME", "Dream home"], ["CAR", "Car"], ["GOLD", "Gold"], ["SAVINGS", "Savings"], ["OTHER_ASSET", "Other asset"]]) },
  { value: "SPORTS_HOBBIES", label: "Sports & hobbies", subs: opts([["HORSE_RIDING", "Horse riding"], ["RUNNING", "Running"], ["HIKING", "Hiking"], ["SPORT", "Sport"], ["HOBBY", "Hobby"]]) },
  { value: "ACHIEVEMENT", label: "Achievement", subs: opts([["AWARD", "Award"], ["MILESTONE", "Milestone"], ["PERSONAL", "Personal"]]) },
  { value: "FUTURE_HORIZON", label: "Future horizon", subs: opts([["GOAL", "Goal"], ["DREAM", "Dream"]]) },
] as const;
export type Category = (typeof CATEGORIES)[number]["value"];

export const STATUSES = opts([["COMPLETED", "Completed"], ["IN_PROGRESS", "In progress"], ["HORIZON", "On the horizon"], ["WISHLIST", "Wishlist"]]);

// The numbers or short texts each kind keeps in `metrics`. `progress` names the [current, target] pair a bar is drawn from.
export type MetricField = { key: string; label: string; kind: "number" | "text"; unit?: string };
const savings: MetricField[] = [{ key: "saved", label: "Saved so far", kind: "number" }, { key: "target", label: "Target", kind: "number" }, { key: "currency", label: "Currency", kind: "text" }];
export const METRICS: Record<string, { fields: MetricField[]; progress?: [string, string]; unit?: string }> = {
  GOLD: { fields: [{ key: "currentGrams", label: "Gold held", kind: "number", unit: "g" }, { key: "targetGrams", label: "Target", kind: "number", unit: "g" }], progress: ["currentGrams", "targetGrams"], unit: "g" },
  HOME: { fields: [{ key: "stage", label: "Stages done", kind: "number" }, { key: "totalStages", label: "Total stages", kind: "number" }, { key: "areaSqFt", label: "Area", kind: "number", unit: "sq ft" }, { key: "budget", label: "Budget", kind: "text" }], progress: ["stage", "totalStages"] },
  CAR: { fields: savings, progress: ["saved", "target"] },
  SAVINGS: { fields: savings, progress: ["saved", "target"] },
  OTHER_ASSET: { fields: savings, progress: ["saved", "target"] },
  SCHOOL: { fields: [{ key: "grade", label: "Grade", kind: "text" }] },
  DEGREE: { fields: [{ key: "grade", label: "Grade", kind: "text" }] },
  CERTIFICATION: { fields: [{ key: "grade", label: "Score", kind: "text" }] },
  COURSE: { fields: [{ key: "grade", label: "Grade", kind: "text" }] },
  RUNNING: { fields: [{ key: "best", label: "Best result", kind: "text" }, { key: "distanceKm", label: "Distance", kind: "number", unit: "km" }] },
  HIKING: { fields: [{ key: "best", label: "Highest point", kind: "text" }, { key: "distanceKm", label: "Distance", kind: "number", unit: "km" }] },
  HORSE_RIDING: { fields: [{ key: "level", label: "Level", kind: "text" }] },
};

export type Metrics = Record<string, number | string>;
export type MilestoneInput = {
  title: string; category: Category; subCategory: string | null; year: string; status: string; institutionOrOrg: string | null;
  location: string | null; description: string; metrics: Metrics | null; skillsOrTags: string[]; sortOrder: number;
  realmCoordinates: { x: number; y: number; biome: string } | null;
};

export const categoryOf = (value: unknown) => CATEGORIES.find((c) => c.value === value);
const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const YEAR = /^(\d{4})(\s*[-–]\s*(\d{4}))?(\+)?$/;

// Checks a create (partial = false) or an update (partial = true: only the fields sent). An error is a sentence.
export function parseMilestone(body: Record<string, unknown>, partial = false, current?: { category: string; subCategory: string | null }): { data: Partial<MilestoneInput> } | { error: string } {
  const has = (k: string) => k in body;
  const out: Partial<MilestoneInput> = {};
  if (!partial || has("title")) {
    const title = text(body.title, 120);
    if (!title) return { error: "Give the milestone a title" };
    out.title = title;
  }
  if (!partial || has("category")) {
    if (!categoryOf(body.category)) return { error: "Choose a category" };
    out.category = body.category as Category;
  }
  const category = out.category ?? current?.category;
  if (!partial || has("subCategory") || has("category")) {
    const sub = body.subCategory === undefined ? (has("category") ? null : current?.subCategory ?? null) : body.subCategory;
    if (sub !== null && sub !== "" && !categoryOf(category)?.subs.some((s) => s.value === sub)) return { error: "That kind doesn't belong to this category" };
    out.subCategory = sub ? String(sub) : null;
  }
  if (!partial || has("year")) {
    const year = text(body.year, 20);
    const m = YEAR.exec(year);
    if (!m || (m[3] && Number(m[3]) < Number(m[1]))) return { error: "Year looks like 2004, 2016-2020 or 2030+" };
    out.year = year.replace(/\s*[-–]\s*/, "-");
  }
  if (!partial || has("status")) {
    const status = body.status ?? "COMPLETED";
    if (!STATUSES.some((s) => s.value === status)) return { error: "Unknown status" };
    out.status = String(status);
  }
  if (!partial || has("institutionOrOrg")) out.institutionOrOrg = text(body.institutionOrOrg, 120) || null;
  if (!partial || has("location")) out.location = text(body.location, 120) || null;
  if (!partial || has("description")) out.description = text(body.description, 5000);
  if (!partial || has("metrics")) {
    const m = parseMetrics(body.metrics, out.subCategory !== undefined ? out.subCategory : current?.subCategory ?? null);
    if (typeof m === "string") return { error: m };
    out.metrics = m;
  }
  if (!partial || has("skillsOrTags")) {
    const raw = Array.isArray(body.skillsOrTags) ? body.skillsOrTags : typeof body.skillsOrTags === "string" ? body.skillsOrTags.split(",") : [];
    const tags = [...new Set(raw.map((t) => text(t, 40)).filter(Boolean))];
    if (tags.length > 20) return { error: "Up to 20 skills or tags" };
    out.skillsOrTags = tags;
  }
  if (!partial || has("sortOrder")) {
    const n = Number(body.sortOrder ?? 0);
    if (!Number.isInteger(n) || Math.abs(n) > 100000) return { error: "Sort order is a whole number" };
    out.sortOrder = n;
  }
  if (has("realmCoordinates")) {
    const r = body.realmCoordinates as { x?: unknown; y?: unknown; biome?: unknown } | null;
    if (r === null) out.realmCoordinates = null;
    else if (r && typeof r.x === "number" && typeof r.y === "number" && r.x >= 0 && r.x <= 1000 && r.y >= 0 && r.y <= 1000) out.realmCoordinates = { x: r.x, y: r.y, biome: text(r.biome, 30) };
    else return { error: "Map position is x and y from 0 to 1000" };
  }
  return { data: out };
}

// Only the metrics this kind keeps: numbers from 0 to a trillion, texts up to 60 characters. Empty values are dropped.
export function parseMetrics(raw: unknown, subCategory: string | null): Metrics | null | string {
  if (raw === null || raw === undefined || raw === "") return null;
  if (typeof raw !== "object" || Array.isArray(raw)) return "Metrics are a set of named values";
  const fields = subCategory ? METRICS[subCategory]?.fields ?? [] : [];
  const out: Metrics = {};
  for (const f of fields) {
    const v = (raw as Record<string, unknown>)[f.key];
    if (v === undefined || v === null || v === "") continue;
    if (f.kind === "number") {
      const n = Number(v);
      if (!Number.isFinite(n) || n < 0 || n > 1e12) return `${f.label} must be a number of 0 or more`;
      out[f.key] = n;
    } else out[f.key] = String(v).trim().slice(0, 60);
  }
  return Object.keys(out).length ? out : null;
}

// How far a goal has come, or null when it has no target to measure against.
export function progressOf(m: { subCategory: string | null; metrics: unknown }) {
  const pair = m.subCategory ? METRICS[m.subCategory]?.progress : undefined;
  const metrics = (m.metrics ?? {}) as Metrics;
  if (!pair) return null;
  const current = Number(metrics[pair[0]] ?? 0), target = Number(metrics[pair[1]]);
  if (!(target > 0)) return null;
  return { current, target, ratio: Math.min(1, Math.max(0, current / target)) };
}

// The first and last year a milestone covers ("2016-2020" → 2016, 2020; "2030+" → 2030, 2030).
export function yearsOf(year: string) {
  const m = YEAR.exec(year.trim());
  if (!m) return null;
  const from = Number(m[1]);
  return { from, to: m[3] ? Number(m[3]) : from };
}

// Oldest first; within a year, by sortOrder, then title.
export function byTimeline<T extends { year: string; sortOrder: number; title: string }>(list: T[]) {
  const start = (y: string) => yearsOf(y)?.from ?? 9999;
  return [...list].sort((a, b) => start(a.year) - start(b.year) || a.sortOrder - b.sortOrder || a.title.localeCompare(b.title));
}

// Future horizons in three buckets, by the last year they reach, from `now` (a year number).
export function horizonOf(year: string, now: number): "1-year" | "3-year" | "10-year" {
  const to = yearsOf(year)?.to ?? now + 10;
  return to <= now + 1 ? "1-year" : to <= now + 3 ? "3-year" : "10-year";
}

// The tabs of the Chronicles view and which milestones each shows.
export const TABS = [
  { value: "all", label: "All timeline" },
  { value: "career", label: "Academics & career" },
  { value: "assets", label: "Home, car & gold" },
  { value: "sports", label: "Sports, horses & hobbies" },
  { value: "horizons", label: "Future horizons" },
  { value: "resume", label: "Resume" },
] as const;
export type Tab = (typeof TABS)[number]["value"];
export function inTab(tab: Tab, m: { category: string; status: string }) {
  switch (tab) {
    case "career": return m.category === "EDUCATION" || m.category === "CAREER";
    case "assets": return m.category === "ASSET_GOAL";
    case "sports": return m.category === "SPORTS_HOBBIES";
    case "horizons": return m.category === "FUTURE_HORIZON" || m.status === "HORIZON" || m.status === "WISHLIST";
    case "resume": return m.category === "EDUCATION" || m.category === "CAREER" || m.category === "ACHIEVEMENT";
    default: return true;
  }
}

// A resume from the milestones: experience and education newest first, achievements, and every skill once.
export function resumeOf<T extends { category: string; year: string; sortOrder: number; title: string; skillsOrTags: string[]; status: string }>(list: T[]) {
  const newest = (cat: string) => byTimeline(list.filter((m) => m.category === cat && m.status !== "WISHLIST")).reverse();
  return {
    experience: newest("CAREER"),
    education: newest("EDUCATION"),
    achievements: newest("ACHIEVEMENT"),
    skills: [...new Set(list.flatMap((m) => m.skillsOrTags))].sort((a, b) => a.localeCompare(b)),
  };
}

// ---- The Living Realm (phase 2): one map, viewBox 1000 x 600, seven areas along a winding path from first school to
// the far future. The Flutter app draws the same layout (apps/mobile/lib/models/life_milestone.dart, realmBiomes).
export const REALM = { width: 1000, height: 600 } as const;
export const BIOMES = [
  { id: "meadows", name: "Childhood Meadows", blurb: "First school and family roots", x: 120, y: 470 },
  { id: "grove", name: "Academy Grove", blurb: "School, college and every degree", x: 270, y: 320 },
  { id: "arena", name: "Gallop Arena & Highlands", blurb: "Horse riding, running, hiking and hobbies", x: 400, y: 140 },
  { id: "valley", name: "Innovation Valley", blurb: "Jobs, projects and the work you lead", x: 500, y: 440 },
  { id: "citadel", name: "The Sarvix Citadel", blurb: "Where you stand today: awards and achievements", x: 630, y: 270 },
  { id: "estate", name: "The Estate", blurb: "Dream home, cars, gold and savings", x: 800, y: 450 },
  { id: "peaks", name: "Celestial Peaks", blurb: "Horizons for the next 1, 3 and 10 years", x: 860, y: 120 },
] as const;
export type BiomeId = (typeof BIOMES)[number]["id"];

// Which area a milestone lives in: its saved map position's area first, else by status and category.
export function biomeOf(m: { category: string; subCategory: string | null; status: string; realmCoordinates?: unknown }): BiomeId {
  const saved = (m.realmCoordinates as { biome?: string } | null | undefined)?.biome;
  if (saved && BIOMES.some((b) => b.id === saved)) return saved as BiomeId;
  if (m.category === "FUTURE_HORIZON" || m.status === "HORIZON" || m.status === "WISHLIST") return "peaks";
  switch (m.category) {
    case "EDUCATION": return m.subCategory === "SCHOOL" ? "meadows" : "grove";
    case "CAREER": return "valley";
    case "ASSET_GOAL": return "estate";
    case "SPORTS_HOBBIES": return "arena";
    default: return "citadel";
  }
}

// Where the n-th marker of an area sits: a saved position, else a small spiral around the area, kept on the map.
export function markerPosition(m: { realmCoordinates?: unknown }, biome: BiomeId, n: number) {
  const saved = m.realmCoordinates as { x?: number; y?: number } | null | undefined;
  if (typeof saved?.x === "number" && typeof saved?.y === "number") return { x: saved.x, y: saved.y };
  const b = BIOMES.find((a) => a.id === biome)!;
  const angle = n * 2.4, r = 46 + 14 * Math.floor(n / 5);
  const clamp = (v: number, max: number) => Math.min(max - 20, Math.max(20, Math.round(v)));
  return { x: clamp(b.x + Math.cos(angle) * r, REALM.width), y: clamp(b.y + 30 + Math.sin(angle) * r * 0.6, REALM.height) };
}

// The illustrated map's nine landmarks. The Estate area holds three (the villa, the motor pavilion and the golden
// treasury), so a car goal sits by the pavilion and gold by the treasury; the phone app keeps to the seven areas.
export const LANDMARKS = [
  { id: "meadows", biome: "meadows", name: "Childhood Meadows", x: 120, y: 455 },
  { id: "grove", biome: "grove", name: "Academy Grove", x: 270, y: 305 },
  { id: "arena", biome: "arena", name: "Gallop Arena & Stables", x: 400, y: 140 },
  { id: "valley", biome: "valley", name: "Innovation Valley", x: 500, y: 425 },
  { id: "citadel", biome: "citadel", name: "The Sarvix Citadel", x: 630, y: 255 },
  { id: "villa", biome: "estate", name: "The Grand Estate", x: 770, y: 415 },
  { id: "motor", biome: "estate", name: "Motor Pavilion", x: 680, y: 540 },
  { id: "treasury", biome: "estate", name: "Golden Treasury", x: 930, y: 548 },
  { id: "peaks", biome: "peaks", name: "Celestial Peaks", x: 860, y: 105 },
] as const;
export type LandmarkId = (typeof LANDMARKS)[number]["id"];

export function landmarkOf(m: { category: string; subCategory: string | null; status: string; realmCoordinates?: unknown }): LandmarkId {
  const biome = biomeOf(m);
  if (biome !== "estate") return biome;
  return m.subCategory === "CAR" ? "motor" : m.subCategory === "GOLD" ? "treasury" : "villa";
}

// The one a landmark's pill shows: something in progress first, else the newest; then by sortOrder and title.
export function featured<T extends { status: string; year: string; sortOrder: number; title: string }>(list: T[]) {
  const live = list.filter((m) => m.status === "IN_PROGRESS");
  return byTimeline(live.length ? live : list).at(-1) ?? null;
}

// The pill's progress text: "65% built" for a home, "140 g / 250 g" for gold, "45% saved" for a fund; null without a target.
export function progressLabel(m: { subCategory: string | null; metrics: unknown }, fmt: { percent: (r: number) => string; number: (n: number) => string }) {
  const p = progressOf(m);
  if (!p) return null;
  if (m.subCategory === "GOLD") return `${fmt.number(p.current)} g / ${fmt.number(p.target)} g`;
  return `${fmt.percent(p.ratio)} ${m.subCategory === "HOME" ? "built" : "saved"}`;
}