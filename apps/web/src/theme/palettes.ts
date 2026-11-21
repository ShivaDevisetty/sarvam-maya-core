// The colour system: Vertix (Dashboard v14, ADR 0024) for every account. One of its five accents and light or dark
// pick the CSS variables; theme/vertix.css adds its type, shapes and depth. No React here, so the settings API and
// looks.ts (under plain ts-node) can validate against it. The Flutter app keeps its own Cashew colours (palettes.dart).

export type Mode = "light" | "dark";
export type ThemePref = "light" | "dark" | "system";

export const THEME_PREFS: ThemePref[] = ["light", "dark", "system"];
export const toThemePref = (value: unknown): ThemePref => (THEME_PREFS as unknown[]).includes(value) ? (value as ThemePref) : "system";

// Colour style, saved in User.palette and set as data-palette on <html> (theme/vertix.css keys off it). Vertix is the
// only one; whatever was saved before (standard, material-you, the old two-tone palette ids) is ignored.
export const PALETTE_IDS = ["vertix"] as const;
export const DEFAULT_PALETTE = PALETTE_IDS[0];

// Category colours, also used for To-Do lists: twelve hues, then a brown and a slate. Colours saved before (any
// #rrggbb) still work; these are only the picker's choices. The same values are in palettes.dart.
export const CATEGORY_COLORS = ["#7AAE64", "#53B287", "#31B1AF", "#50AAD8", "#7CA0E7", "#9E97E8", "#C28DD6", "#E8838A", "#E58959", "#D5933A", "#B4A137", "#E88669", "#94756C", "#818D97"];

export const isHexColor = (value: unknown): value is string => typeof value === "string" && /^#[0-9a-fA-F]{6}$/.test(value);

const channels = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const toHex = (rgb: number[]) => `#${rgb.map((c) => Math.round(c).toString(16).padStart(2, "0")).join("")}`.toUpperCase();
const mix = (a: string, b: string, amount: number) => { const [x, y] = [channels(a), channels(b)]; return toHex(x.map((c, i) => c * amount + y[i] * (1 - amount))); };

function luminance(hex: string) {
  const [r, g, b] = channels(hex).map((c) => c / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrastOf(a: string, b: string) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}
// `color` moved toward black (on light backgrounds) or white (on dark) until it reaches `min` against `back`.
function readable(color: string, back: string, min: number) {
  const toward = luminance(back) > 0.4 ? "#000000" : "#FFFFFF";
  for (let step = 0; step <= 20; step++) {
    const c = mix(toward, color, step / 20);
    if (contrastOf(c, back) >= min) return c;
  }
  return toward;
}

// Text/icon colour on top of any swatch: whichever of near-white or near-black reads better (WCAG contrast).
export function onAccentFor(hex: string) {
  const l = luminance(hex);
  return 1.05 / (l + 0.05) >= (l + 0.05) / (luminance("#141414") + 0.05) ? "#FFFFFF" : "#141414";
}

// Vertix's accents (its base.css), with the two that fail WCAG AA nudged until they pass: the orange (#EF6537 →
// #EA5F30) and the blue (#3D6EF5 → #3566E8). Main buttons are its solid black (--btn-bg); the accent is for
// highlights, toggles and selections.
export const VERTIX_ACCENTS = [
  { name: "Orange", accent: "#EA5F30", accent2: "#F68B5F" },
  { name: "Blue", accent: "#3566E8", accent2: "#6D93FF" },
  { name: "Green", accent: "#14A06A", accent2: "#43C890" },
  { name: "Violet", accent: "#7C4FE0", accent2: "#A07EF3" },
  { name: "Rose", accent: "#E5407A", accent2: "#F574A0" },
] as const;
// A saved accent that isn't one of these (one picked before Vertix) shows as orange.
export const vertixAccent = (hex: string | null | undefined) => VERTIX_ACCENTS.find((a) => a.accent === hex?.toUpperCase()) ?? VERTIX_ACCENTS[0];

// The CSS variables for one accent and mode; applyPalette.ts sets them on <html>, and globals.css derives the rest.
// Vertix's neutrals, with its grey text darkened for WCAG AA (#8C8C8C → #6B6B6B).
export function schemeVars(accentHex: string | null | undefined, mode: Mode): Record<string, string> {
  const { accent, accent2 } = vertixAccent(accentHex);
  const light = mode === "light";
  const n = light
    ? { bg: "#F4F4F4", surface: "#FFFFFF", soft: "#F5F5F5", soft3: "#E1E1E1", line: "#ECECEC", ink: "#141414", ink2: "#3B3B3B", muted: "#6B6B6B", solid: "#181818", onSolid: "#FFFFFF" }
    : { bg: "#0F0F11", surface: "#18181B", soft: "#202024", soft3: "#34343A", line: "#242428", ink: "#F4F4F5", ink2: "#D0D0D5", muted: "#8D8D96", solid: "#F4F4F5", onSolid: "#111113" };
  const container = mix(accent, n.surface, light ? 0.12 : 0.18); // v14's --accent-soft
  return {
    "--bg": n.bg, "--text": n.ink, "--text-muted": n.muted,
    "--accent": accent, "--on-accent": onAccentFor(accent), "--accent-2": accent2,
    "--accent-text": readable(readable(accent, n.bg, 4.5), n.surface, 4.5), // on the page and on cards
    "--secondary": n.ink2, "--on-secondary": n.onSolid,
    "--container": container, "--on-container": readable(accent, container, 4.5),
    "--surface": n.surface, "--surface-2": n.soft, "--surface-3": n.soft3, "--border": n.line,
    "--btn-bg": n.solid, "--btn-fg": n.onSolid,
    "--sb-border": n.line, "--nav-bg": n.surface, "--nav-indicator": container,
    "--shadow-color": light ? "rgb(20 20 20 / 0.06)" : "transparent",
    // v14's rail: a white column with the open page as a solid pill.
    "--sb-bg": "var(--surface)", "--sb-text": "var(--text)", "--sb-active-bg": n.solid, "--sb-active-text": n.onSolid,
    "--sb-muted": "var(--text-muted)", "--sb-dim": "var(--text-muted)", "--sb-icon": n.ink2, "--sb-danger": "var(--danger)",
    "--sb-divider": "var(--sb-border)", "--sb-hover": "color-mix(in oklab, var(--text) 6%, transparent)", "--sb-input-bg": "var(--surface-2)",
  };
}
