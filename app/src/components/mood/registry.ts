import type { WorldGroup, WorldMeta } from "./types";

// Metadata only: the Mood dropdown reads this without loading any world code. `load` is the lazy import.
// All 17 worlds, in the prototype's order (docs/reference/mood-worlds.html).
export const WORLDS: WorldMeta[] = [
  { id: "blackhole", title: "Black hole", group: "Space", kind: "3d", load: () => import("./worlds/blackHole"),
    description: "A dark heart wrapped in a blazing ring of light. Particles spiral inward, faster near the edge, while the camera slowly pulls back into space." },
  { id: "galaxy", title: "Galaxy core", group: "Space", kind: "3d", load: () => import("./worlds/galaxyCore"),
    description: "A spiral galaxy turning slowly, with a jet of light shooting from its heart. The camera swoops down from above to the galactic plane." },
  { id: "solar", title: "Solar system in motion", group: "Space", kind: "3d", load: () => import("./worlds/solarSystem"),
    description: "The sun races forward through space and every planet traces a spiral behind it. Each planet is one of your modules." },
  { id: "multiverse", title: "Multiverse", group: "Space", kind: "3d", load: () => import("./worlds/multiverse"),
    description: "Bubble universes connected by threads of light, each with its own galaxy inside. The camera travels across the web and arrives at yours." },
  { id: "brahmanda", title: "Infinite worlds", group: "Spiritual", kind: "3d", load: () => import("./worlds/infiniteWorlds"),
    description: "Inspired by Brahmanda: a golden cosmic ocean breathes slowly, and countless universe-bubbles rise from it and drift upward like breath." },
  { id: "thousandsuns", title: "Thousand suns", group: "Spiritual", kind: "3d", load: () => import("./worlds/thousandSuns"),
    description: "An abstract take on the Vishwaroopa: light at the scale of a thousand suns, with endless rays, turning wheels and whole galaxies orbiting it. The camera reveals its size." },
  { id: "sacredgeometry", title: "Sacred geometry", group: "Spiritual", kind: "3d", load: () => import("./worlds/sacredGeometry"),
    description: "Om forms from stardust and ripples outward, then the particles reshape into a Sri Yantra that breathes and turns slowly." },
  { id: "temple", title: "Temple at dawn", group: "Spiritual", kind: "2d", load: () => import("./worlds/templeDawn"),
    description: "A temple gopuram against the sunrise, diyas flickering along the steps, incense smoke curling upward and the whole scene mirrored in the temple tank." },
  { id: "symbols", title: "Sacred symbols", group: "Spiritual", kind: "2d", load: () => import("./worlds/sacredSymbols"),
    description: "Golden stardust flows from one sacred symbol to the next: Om, lotus, trishul, swastik, diya and Sri Chakra, each one breathing with light." },
  { id: "morning", title: "Peaceful morning", group: "Nature", kind: "2d", load: () => import("./worlds/peacefulMorning"),
    description: "Forest, sunrise, birds and clouds. The sun climbs over misty hills while a flock drifts across a soft pink sky." },
  { id: "rain", title: "Rainy forest", group: "Nature", kind: "2d", load: () => import("./worlds/rainyForest"),
    description: "Forest, rain, fog and animals. Layers of pines fade into drifting fog, lightning flickers far away, and a deer grazes in the downpour." },
  { id: "oceansunset", title: "Ocean sunset", group: "Nature", kind: "2d", load: () => import("./worlds/oceanSunset"),
    description: "Ocean, sunset, fish and clouds. The sun slowly sinks into a glowing sea while schools of fish swim through the light below the surface." },
  { id: "nightocean", title: "Night ocean", group: "Nature", kind: "2d", load: () => import("./worlds/nightOcean"),
    description: "Ocean, moon, stars and bioluminescence. Waves roll in under the moonlight and glow electric blue as they break on the shore." },
  { id: "mountains", title: "Mountain sunrise", group: "Nature", kind: "2d", load: () => import("./worlds/mountainSunrise"),
    description: "Mountains, sunrise, clouds and birds. The sun rises behind a snow peak above a sea of clouds, and eagles glide slowly past." },
  { id: "evening", title: "Magical evening", group: "Nature", kind: "2d", load: () => import("./worlds/magicalEvening"),
    description: "Forest, sunset, fireflies and moon. Twilight settles over a still lake, a crescent moon rises, and fireflies drift and blink between the trees." },
  { id: "aurora", title: "Aurora ocean", group: "Nature", kind: "2d", load: () => import("./worlds/auroraOcean"),
    description: "Ocean, aurora, stars and whales. Green and violet curtains ripple across the sky, mirrored in the sea, while a whale breaches and slips away." },
  { id: "energy", title: "Energy clash", group: "Energy", kind: "2d", load: () => import("./worlds/energyClash"),
    description: "Two opposing energies, warm amber and cold cyan, collide in the middle. Their light streams crackle, tangle and push each other back and forth." },
];

export const GROUPS: WorldGroup[] = ["Space", "Spiritual", "Nature", "Energy"];
export const findWorld = (id: string) => WORLDS.find((w) => w.id === id);

// Mood choices: a world id, or one of these two modes.
export const AUTO = "auto";
export const SURPRISE = "random";
export type MoodChoice = string;

// Time-of-day schedule. `hourFrom` is inclusive; the last row wraps past midnight.
const SCHEDULE: { from: number; world: string }[] = [
  { from: 5, world: "morning" },
  { from: 9, world: "mountains" },
  { from: 12, world: "solar" },
  { from: 16, world: "oceansunset" },
  { from: 19, world: "evening" },
  { from: 21, world: "nightocean" },
  { from: 23, world: "aurora" },
];

// Hook for later: weather-driven overrides, e.g. rain -> Rainy forest. Return a world id to override, or null.
export type WeatherHint = { condition: "clear" | "cloudy" | "rain" | "snow" | "storm" } | null;
function weatherOverride(weather: WeatherHint): string | null {
  void weather; // TODO: map conditions once the app has its free weather API (e.g. rain -> "rain").
  return null;
}

export function autoWorld(now: Date, weather: WeatherHint = null): string {
  const override = weatherOverride(weather);
  if (override && findWorld(override)) return override;
  const h = now.getHours();
  const row = [...SCHEDULE].reverse().find((r) => h >= r.from) ?? SCHEDULE[SCHEDULE.length - 1]; // 00-05 -> the 23:00 row
  // Every scheduled id exists; the fallback only guards against a future rename.
  return findWorld(row.world) ? row.world : WORLDS[0].id;
}

export function resolveChoice(choice: MoodChoice, currentId: string | null, now = new Date()): string {
  if (choice === AUTO) return autoWorld(now);
  if (choice === SURPRISE) {
    const pool = WORLDS.filter((w) => w.id !== currentId);
    return (pool.length ? pool : WORLDS)[Math.floor(Math.random() * (pool.length || WORLDS.length))].id;
  }
  return findWorld(choice) ? choice : autoWorld(now);
}
