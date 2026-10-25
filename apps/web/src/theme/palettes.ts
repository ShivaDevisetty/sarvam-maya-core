// Cashew's colour system (github.com/jameskokoska/Cashew, lib/colors.dart): one accent colour seeds a Material 3 scheme
// (Scheme.light/dark: the same code as Flutter 3.19's ColorScheme.fromSeed, which Cashew is built with), and Cashew's own
// app colours (lightDarkAccent and friends) are mixed from it. "Material You" tints the background with the accent;
// "full black" keeps the dark background black with it on. No React here, so the settings API can validate against it.
import { Scheme, argbFromHex, hexFromArgb } from "@material/material-color-utilities";

export type Mode = "light" | "dark";
export type ThemePref = "light" | "dark" | "system";

export const THEME_PREFS: ThemePref[] = ["light", "dark", "system"];
export const toThemePref = (value: unknown): ThemePref => (THEME_PREFS as unknown[]).includes(value) ? (value as ThemePref) : "system";

// Colour style, saved in User.palette (the column kept its old name). Old two-tone palette ids read as "standard".
export const PALETTE_IDS = ["standard", "material-you", "material-you-black"] as const;
export type PaletteId = (typeof PALETTE_IDS)[number];
export const DEFAULT_PALETTE: PaletteId = "standard";
export const toPalette = (value: unknown): PaletteId => (PALETTE_IDS as readonly unknown[]).includes(value) ? (value as PaletteId) : DEFAULT_PALETTE;

// Cashew's default accent, and its accent picker (selectableAccentColors: Material 2 shade 400, indigo shade 500).
export const DEFAULT_ACCENT = "#1B447A";
export const ACCENT_PRESETS = ["#66BB6A", "#26C6DA", "#42A5F5", "#3F51B5", "#7E57C2", "#AB47BC", "#EF5350", "#FFA726", "#FFEE58"];

// Cashew's category colours (selectableColors: Material 2 shade 400, indigo shade 500), also used for To-Do lists.
export const CATEGORY_COLORS = ["#66BB6A", "#26A69A", "#26C6DA", "#42A5F5", "#3F51B5", "#7E57C2", "#AB47BC", "#EF5350", "#FFA726", "#FFEE58", "#FF7043", "#8D6E63", "#BDBDBD", "#78909C"];

export const isHexColor = (value: unknown): value is string => typeof value === "string" && /^#[0-9a-fA-F]{6}$/.test(value);

const channels = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const toHex = (rgb: number[]) => `#${rgb.map((c) => Math.round(c).toString(16).padStart(2, "0")).join("")}`.toUpperCase();
// Cashew's lightenPastel / darkenPastel: white or black laid over the colour at `amount` opacity.
const lighten = (hex: string, amount: number) => toHex(channels(hex).map((c) => c + (255 - c) * amount));
const darken = (hex: string, amount: number) => toHex(channels(hex).map((c) => c * (1 - amount)));

// Cashew swaps the generated scheme for a fixed blue-grey one when the accent is (nearly) grey (getGrayScaleColorScheme).
const isGray = (hex: string) => { const [r, g, b] = channels(hex); return Math.abs(r - g) <= 15 && Math.abs(r - b) <= 15 && Math.abs(g - b) <= 15; };
const GRAY = {
  light: { primary: "#455A64", onPrimary: "#FFFFFF", secondary: "#37474F", secondaryContainer: "#CFD8DC", onSecondaryContainer: "#000000", tertiary: "#607D8B" },
  dark: { primary: "#B0BEC5", onPrimary: "#000000", secondary: "#9E9E9E", secondaryContainer: "#424242", onSecondaryContainer: "#FFFFFF", tertiary: "#90A4AE" },
};

// The CSS variables for one accent, style and mode; applyPalette.ts sets them on <html>, globals.css derives the rest.
export function schemeVars(accentHex: string | null | undefined, palette: string, mode: Mode): Record<string, string> {
  const accent = isHexColor(accentHex) ? accentHex : DEFAULT_ACCENT;
  const style = toPalette(palette);
  const you = style !== "standard";
  const light = mode === "light";
  const gray = isGray(accent);
  const m = gray ? null : (light ? Scheme.light : Scheme.dark)(argbFromHex(accent));
  const s = m
    ? { primary: hexFromArgb(m.primary), onPrimary: hexFromArgb(m.onPrimary), secondary: hexFromArgb(m.secondary), secondaryContainer: hexFromArgb(m.secondaryContainer), onSecondaryContainer: hexFromArgb(m.onSecondaryContainer), tertiary: hexFromArgb(m.tertiary) }
    : GRAY[mode];
  const pastel = (hex: string, amount: number) => (light ? lighten(hex, amount) : darken(hex, amount)); // dynamicPastel
  const well = light ? (you ? lighten(accent, 0.6) : "#F7F7F7") : you ? darken(accent, 0.83) : "#161616"; // lightDarkAccent
  return {
    "--bg": light ? (you ? (gray ? "#ECEFF1" : lighten(accent, 0.91)) : "#FFFFFF") : style === "material-you" ? (gray ? "#0F0F0F" : darken(accent, 0.92)) : "#000000",
    "--text": light ? "#000000" : "#FFFFFF",
    // Cashew's "increase text contrast" shade of textLight, so small muted text passes WCAG AA on every background.
    "--text-muted": light ? "rgb(0 0 0 / 0.7)" : "rgb(255 255 255 / 0.65)",
    "--accent": s.primary,
    "--on-accent": s.onPrimary,
    "--accent-2": s.tertiary,
    "--secondary": s.secondary,
    "--container": s.secondaryContainer,
    "--on-container": s.onSecondaryContainer,
    "--surface": light ? (you ? lighten(accent, 0.92) : "#FFFFFF") : you ? darken(accent, 0.8) : "#242424", // lightDarkAccentHeavyLight: cards
    "--surface-2": well, // inputs, chips, inner panels
    "--surface-3": light ? "#EBEBEB" : "#444444", // lightDarkAccentHeavy: progress tracks, disabled buttons
    "--border": light ? (you ? "rgb(0 0 0 / 0.06)" : "#F0F0F0") : you ? "rgb(255 255 255 / 0.075)" : "rgb(54 54 54 / 0.44)", // dividerColor
    "--btn-bg": you ? pastel(s.primary, 0.15) : s.secondaryContainer,
    "--btn-fg": you ? pastel(s.onPrimary, 0.2) : s.onSecondaryContainer,
    "--sb-border": you ? (light ? s.secondaryContainer : darken(s.secondaryContainer, 0.6)) : well,
    // Phone navigation bar (getBottomNavbarBackgroundColor) and its selected-item pill.
    "--nav-bg": you ? (light ? lighten(s.secondaryContainer, 0.4) : darken(s.secondaryContainer, 0.45)) : well,
    "--nav-indicator": you ? pastel(s.primary, 0.6) : s.secondaryContainer,
    "--shadow-color": !light && you ? "transparent" : light ? "rgb(90 90 90 / 0.12)" : "rgb(116 116 116 / 0.12)", // shadowColorLight, alpha 30
  };
}

function luminance(hex: string) {
  const [r, g, b] = channels(hex).map((c) => c / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

// Text/icon colour on top of any swatch: whichever of near-white or near-black reads better (WCAG contrast).
export function onAccentFor(hex: string) {
  const l = luminance(hex);
  return 1.05 / (l + 0.05) >= (l + 0.05) / (luminance("#141414") + 0.05) ? "#FFFFFF" : "#141414";
}
