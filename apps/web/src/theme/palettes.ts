// The colour system: Pearl Aurora (ADR 0029, after Sarvix, ADR 0024) for every account. One of its five accents and light or dark
// pick the CSS variables; theme/sarvix.css adds its type, shapes and depth. No React here, so the settings API and
// looks.ts (under plain ts-node) can validate against it. The Flutter app keeps the same colours (palettes.dart, checked).

export type Mode = "light" | "dark";
export type ThemePref = "light" | "dark" | "system";

export const THEME_PREFS: ThemePref[] = ["light", "dark", "system"];
export const toThemePref = (value: unknown): ThemePref => (THEME_PREFS as unknown[]).includes(value) ? (value as ThemePref) : "system";

// Colour style, saved in User.palette and set as data-palette on <html> (theme/sarvix.css keys off it). Sarvix is the
// only one; whatever was saved before (standard, material-you, the old two-tone palette ids) is ignored.
export const PALETTE_IDS = ["sarvix"] as const;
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

// Pearl Aurora's accents (ADR 0029). Each is darkened from the concept until white text on it, and it as text on the
// pearl background, pass WCAG AA (the concept's teal #078F8B is 3.95:1); the bright tints (accent2: mint, sky,
// lavender, blush, honey) are fills only. Main buttons are the accent's solid pill.
export const ACCENTS = [
  { name: "Teal", accent: "#067F7B", accent2: "#69D8C8" },
  { name: "Blue", accent: "#1F6FD1", accent2: "#5C9CEB" },
  { name: "Violet", accent: "#6655D1", accent2: "#9A8BF0" },
  { name: "Rose", accent: "#B8456D", accent2: "#F4A3A6" },
  { name: "Amber", accent: "#946000", accent2: "#FFC76B" },
] as const;
// A saved accent that isn't one of these (one picked before Pearl) shows as teal.
export const accentFor = (hex: string | null | undefined) => ACCENTS.find((a) => a.accent === hex?.toUpperCase()) ?? ACCENTS[0];

// The CSS variables for one accent and mode; applyPalette.ts sets them on <html>, and globals.css derives the rest.
// Pearl's neutrals (light) and Aurora Night's (dark): blue-grey ink on pearl, every text pair AA (check:palettes).
export const NEUTRALS = {
  light: { bg: "#F7FAFC", surface: "#FFFFFF", soft: "#F1F6F8", soft3: "#DCE6EA", line: "#E3ECEF", ink: "#172530", ink2: "#33434C", muted: "#5A6B75", onSolid: "#FFFFFF" },
  dark: { bg: "#0E161B", surface: "#152129", soft: "#1B2A33", soft3: "#2A3C46", line: "#24343D", ink: "#E8F1F4", ink2: "#C5D3D9", muted: "#9DB0BA", onSolid: "#0E161B" },
} as const;
export function schemeVars(accentHex: string | null | undefined, mode: Mode): Record<string, string> {
  const { accent: base, accent2 } = accentFor(accentHex);
  const light = mode === "light";
  const n = NEUTRALS[mode];
  // Aurora Night lifts the accent until it reads as text on the dark page (teal #067F7B becomes a brighter teal with
  // near-black text on its buttons); the Flutter client does the same (tokens.dart AppColors._pearl).
  const accent = light ? base : readable(base, n.bg, 4.5);
  const container = mix(accent, n.surface, light ? 0.12 : 0.22); // the accent's soft tint
  return {
    "--bg": n.bg, "--text": n.ink, "--text-muted": n.muted,
    "--accent": accent, "--on-accent": onAccentFor(accent), "--accent-2": accent2,
    "--accent-text": readable(readable(accent, n.bg, 4.5), n.surface, 4.5), // on the page and on cards
    "--secondary": n.ink2, "--on-secondary": n.onSolid,
    "--container": container, "--on-container": readable(accent, container, 4.5),
    "--surface": n.surface, "--surface-2": n.soft, "--surface-3": n.soft3, "--border": n.line,
    "--btn-bg": accent, "--btn-fg": onAccentFor(accent),
    "--sb-border": n.line, "--nav-bg": n.surface, "--nav-indicator": container,
    "--shadow-color": light ? "rgb(23 37 48 / 0.06)" : "rgb(0 0 0 / 0.35)",
    // Pearl's rail: a white column with the open page as the accent's soft tint.
    "--sb-bg": "var(--surface)", "--sb-text": "var(--text)", "--sb-active-bg": container, "--sb-active-text": readable(accent, container, 4.5),
    "--sb-muted": "var(--text-muted)", "--sb-dim": "var(--text-muted)", "--sb-icon": n.ink2, "--sb-danger": "var(--danger)",
    "--sb-divider": "var(--sb-border)", "--sb-hover": "color-mix(in oklab, var(--text) 6%, transparent)", "--sb-input-bg": "var(--surface-2)",
    // Module hues for Appearance › Icon colour › Colorful (ADR 0030): the category colours, moved until an icon reads
    // at 3:1 on cards and on the page in this mode (the same as Flutter's moduleHue in palettes.dart).
    ...Object.fromEntries(CATEGORY_COLORS.map((c, i) => [`--mod-${i}`, readable(readable(c, n.surface, 3), n.bg, 3)])),
  };
}
