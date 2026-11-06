// The Living Realm's illustration colours (My Journey, components/journey/RealmMap.tsx). Like the category colours,
// these are fixed hues for a picture, not scheme colours, so they live here and never in components (DESIGN.md, My
// Journey). The day palette is drawn by hand; dawn and twilight are mixed from it, with their own sky, sun and lights.
export type RealmAtmosphere = "dawn" | "day" | "twilight";

const DAY = {
  skyTop: "#9ED7E8", skyBottom: "#FDFBF7", sun: "#FFE29A", cloud: "#FFFFFF",
  peak: "#8FA3A6", peakShade: "#6F8587", snow: "#F7FAFA",
  hillFar: "#7FB89A", hillMid: "#4E9C76", hillNear: "#2F7D5B", meadow: "#8CC67A", forest: "#0D4A3E",
  river: "#5FB4D9", riverLight: "#C9EBF6", trail: "#D9C6A0", cobble: "#B8A27A",
  stone: "#E6DEC9", stoneShade: "#C9BEA3", timber: "#B7794A", timberShade: "#8E5A35", roof: "#C2452D", roofShade: "#9A3422",
  copper: "#3FA38A", brass: "#C9A13B", gold: "#F2C14E", goldShade: "#C99A2B",
  glass: "#BFE3EE", glassShade: "#86C2D6", window: "#7DB7CC", solar: "#24456A",
  pool: "#55C2E0", fence: "#F5EFE6", accent: "#F97356", teal: "#0D4A3E", cream: "#F5EFE6",
  pine: "#1F6B4F", pineShade: "#14513B", blossom: "#F7B6C2", leaf: "#5BAA6A", trunk: "#7A5232",
  car: "#F97356", smoke: "#FFFFFF", bird: "#33434A", lantern: "#FFD27A",
};
export type RealmPalette = typeof DAY;

// Mixes two #rrggbb colours: t = 0 keeps `a`, t = 1 gives `b`.
export function mix(a: string, b: string, t: number) {
  const n = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const [x, y] = [n(a), n(b)];
  return `#${x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, "0")).join("")}`;
}
const shade = (toward: string, t: number, keep: (keyof RealmPalette)[] = []) =>
  Object.fromEntries(Object.entries(DAY).map(([k, v]) => [k, keep.includes(k as keyof RealmPalette) ? v : mix(v, toward, t)])) as RealmPalette;

export const REALM_PALETTES: Record<RealmAtmosphere, RealmPalette> = {
  day: DAY,
  dawn: { ...shade("#F9A87E", 0.16, ["accent", "lantern"]), skyTop: "#F7B79B", skyBottom: "#FDE7D2", sun: "#FF9E6E", cloud: "#FFE3D3", window: "#FFC98A" },
  twilight: {
    ...shade("#0B2E2A", 0.58, ["accent", "lantern", "gold"]),
    skyTop: "#071F1C", skyBottom: "#0D4A3E", sun: "#F5EFE6", cloud: "#1C4A43", window: "#FFD27A", smoke: "#9DB5B0", bird: "#0B2E2A",
  },
};
