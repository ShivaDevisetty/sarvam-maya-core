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

// The earlier two-tone palettes (before ADR 0008): `accent` (the pair's most colourful side, unique per palette, so it
// also tells which palette is picked) seeds the scheme, and `sidebar` brings back the old sidebar colours for each
// mode, as [background, text, selected pill, selected text]. `swatch` is the old pair, shown on the picker.
type SidebarColors = [string, string, string, string];
export const PALETTE_ACCENTS: { name: string; swatch: [string, string]; accent: string; sidebar: Record<Mode, SidebarColors> }[] = [
  { name: "Tiffany × Dark Gray", swatch: ["#21F1A8", "#171717"], accent: "#21F1A8",
    sidebar: { light: ["#171717", "#F2FDF8", "#21F1A8", "#171717"], dark: ["#21F1A8", "#171717", "#171717", "#21F1A8"] } },
  { name: "True Pink × Chill White", swatch: ["#FD1843", "#FFF9FA"], accent: "#FD1843",
    sidebar: { light: ["#FD1843", "#FFF9FA", "#FFF9FA", "#FD1843"], dark: ["#FD1843", "#FFF9FA", "#FFF9FA", "#FD1843"] } },
  { name: "Charcoal Violet × Cyber Lime", swatch: ["#3C1A47", "#B6FF00"], accent: "#3C1A47",
    sidebar: { light: ["#3C1A47", "#F4FFE0", "#B6FF00", "#3C1A47"], dark: ["#B6FF00", "#3C1A47", "#3C1A47", "#B6FF00"] } },
  { name: "Cyprus × Sand", swatch: ["#004741", "#F0EDE4"], accent: "#004741",
    sidebar: { light: ["#004741", "#F0EDE4", "#F0EDE4", "#004741"], dark: ["#F0EDE4", "#004741", "#004741", "#F0EDE4"] } },
  { name: "Lime Sprout × Fresh Canopy", swatch: ["#E4FD97", "#2D3E2C"], accent: "#E4FD97",
    sidebar: { light: ["#2D3E2C", "#E4FD97", "#E4FD97", "#2D3E2C"], dark: ["#E4FD97", "#2D3E2C", "#2D3E2C", "#E4FD97"] } },
  { name: "Milky × Mantis", swatch: ["#FFFDF1", "#59C749"], accent: "#59C749",
    sidebar: { light: ["#59C749", "#10240C", "#FFFDF1", "#2E7A24"], dark: ["#59C749", "#10240C", "#FFFDF1", "#2E7A24"] } },
  { name: "Turmeric × Malt", swatch: ["#FFBE0B", "#2A2312"], accent: "#FFBE0B",
    sidebar: { light: ["#2A2312", "#FFBE0B", "#FFBE0B", "#2A2312"], dark: ["#FFBE0B", "#2A2312", "#2A2312", "#FFBE0B"] } },
  { name: "Silver × Luminous Moss", swatch: ["#141414", "#2BEE34"], accent: "#2BEE34",
    sidebar: { light: ["#141414", "#2BEE34", "#2BEE34", "#141414"], dark: ["#2BEE34", "#141414", "#141414", "#2BEE34"] } },
  { name: "Skin Tone × Bridal", swatch: ["#FFC6A8", "#741A2F"], accent: "#741A2F",
    sidebar: { light: ["#741A2F", "#FFC6A8", "#FFC6A8", "#741A2F"], dark: ["#FFC6A8", "#741A2F", "#741A2F", "#FFC6A8"] } },
  { name: "Ghost × Persian", swatch: ["#F7F7FF", "#27187E"], accent: "#27187E",
    sidebar: { light: ["#27187E", "#F7F7FF", "#F7F7FF", "#27187E"], dark: ["#F7F7FF", "#27187E", "#27187E", "#F7F7FF"] } },
  { name: "Peach Fuzz × Slate Gray", swatch: ["#FEDAB8", "#203C3D"], accent: "#FEDAB8",
    sidebar: { light: ["#203C3D", "#FEDAB8", "#FEDAB8", "#203C3D"], dark: ["#FEDAB8", "#203C3D", "#203C3D", "#FEDAB8"] } },
  { name: "Cloud Dancer × Wild Strawberry", swatch: ["#F0EEE9", "#F15596"], accent: "#F15596",
    sidebar: { light: ["#F15596", "#FFFFFF", "#F0EEE9", "#B8336B"], dark: ["#F15596", "#FFFFFF", "#F0EEE9", "#B8336B"] } },
  { name: "Royal × Peach", swatch: ["#542A52", "#FB9B8A"], accent: "#542A52",
    sidebar: { light: ["#542A52", "#FB9B8A", "#FB9B8A", "#542A52"], dark: ["#FB9B8A", "#542A52", "#542A52", "#FB9B8A"] } },
  { name: "Coral × Teal", swatch: ["#FF6B54", "#14B8A6"], accent: "#FF6B54",
    sidebar: { light: ["#14B8A6", "#062B27", "#FF6B54", "#1A0A06"], dark: ["#FF6B54", "#1A0A06", "#0B2A27", "#FF6B54"] } },
  { name: "Navy × Orange", swatch: ["#14213D", "#FF6B35"], accent: "#FF6B35",
    sidebar: { light: ["#14213D", "#F1F4FA", "#FF6B35", "#14213D"], dark: ["#FF6B35", "#14213D", "#14213D", "#FF6B35"] } },
  { name: "Magenta × Yellow", swatch: ["#D6249F", "#FFD23F"], accent: "#D6249F",
    sidebar: { light: ["#D6249F", "#FFFFFF", "#FFD23F", "#3A0A2B"], dark: ["#FFD23F", "#3A0A2B", "#D6249F", "#FFFFFF"] } },
  { name: "Emerald × Lavender", swatch: ["#087F5B", "#BFA2DB"], accent: "#087F5B",
    sidebar: { light: ["#087F5B", "#FFFFFF", "#BFA2DB", "#0E2A20"], dark: ["#BFA2DB", "#1E1230", "#087F5B", "#FFFFFF"] } },
  { name: "Jet Black × Orchid", swatch: ["#1D1D1D", "#E5BDDF"], accent: "#E5BDDF",
    sidebar: { light: ["#1D1D1D", "#E5BDDF", "#E5BDDF", "#1D1D1D"], dark: ["#E5BDDF", "#1D1D1D", "#1D1D1D", "#E5BDDF"] } },
  { name: "Wine Ash × Turquoise", swatch: ["#32292F", "#99E1D9"], accent: "#99E1D9",
    sidebar: { light: ["#32292F", "#99E1D9", "#99E1D9", "#32292F"], dark: ["#99E1D9", "#32292F", "#32292F", "#99E1D9"] } },
  { name: "Teal × Mint", swatch: ["#128C7E", "#25D366"], accent: "#128C7E",
    sidebar: { light: ["#128C7E", "#FFFFFF", "#25D366", "#062B21"], dark: ["#128C7E", "#FFFFFF", "#25D366", "#062B21"] } },
  { name: "Purple × Indigo", swatch: ["#464EB8", "#6264A7"], accent: "#464EB8",
    sidebar: { light: ["#464EB8", "#FFFFFF", "#6264A7", "#FFFFFF"], dark: ["#464EB8", "#FFFFFF", "#6264A7", "#FFFFFF"] } },
  { name: "Mint × Dark Slate", swatch: ["#10A37F", "#202123"], accent: "#10A37F",
    sidebar: { light: ["#10A37F", "#FFFFFF", "#202123", "#FFFFFF"], dark: ["#10A37F", "#FFFFFF", "#202123", "#FFFFFF"] } },
  { name: "Terracotta × Cream", swatch: ["#D97756", "#FBF0DF"], accent: "#D97756",
    sidebar: { light: ["#D97756", "#FFFFFF", "#FBF0DF", "#7A3A22"], dark: ["#D97756", "#FFFFFF", "#FBF0DF", "#7A3A22"] } },
  { name: "Slate × Emerald", swatch: ["#0F172A", "#10A37F"], accent: "#0F172A",
    sidebar: { light: ["#0F172A", "#F9F9F9", "#10A37F", "#04120E"], dark: ["#1E293B", "#E2E8F0", "#10A37F", "#04120E"] } },
  { name: "Alpine × Lavender", swatch: ["#0C6A50", "#BFA2DB"], accent: "#0C6A50",
    sidebar: { light: ["#0C6A50", "#FDFBF2", "#BFA2DB", "#1E1230"], dark: ["#0C6A50", "#FDFBF2", "#BFA2DB", "#1E1230"] } },
  { name: "Azure Blue × Seafoam", swatch: ["#0078D4", "#00BCF2"], accent: "#0078D4",
    sidebar: { light: ["#0078D4", "#FFFFFF", "#00BCF2", "#002B45"], dark: ["#0078D4", "#FFFFFF", "#00BCF2", "#002B45"] } },
  { name: "Squid Ink × Orange", swatch: ["#232F3E", "#FF9900"], accent: "#FF9900",
    sidebar: { light: ["#232F3E", "#FFFFFF", "#FF9900", "#232F3E"], dark: ["#232F3E", "#FFFFFF", "#FF9900", "#232F3E"] } },
  { name: "Glacier Ice × Blue", swatch: ["#29B6F6", "#0056B3"], accent: "#29B6F6",
    sidebar: { light: ["#29B6F6", "#05324A", "#0056B3", "#FFFFFF"], dark: ["#29B6F6", "#05324A", "#0056B3", "#FFFFFF"] } },
  { name: "Brick Red × Amber", swatch: ["#FF3621", "#FF9900"], accent: "#FF3621",
    sidebar: { light: ["#FF3621", "#FFFFFF", "#FF9900", "#2A0A04"], dark: ["#FF3621", "#FFFFFF", "#FF9900", "#2A0A04"] } },
  { name: "Black × White", swatch: ["#0A0A0A", "#FFFFFF"], accent: "#0A0A0A",
    sidebar: { light: ["#0A0A0A", "#FFFFFF", "#FFFFFF", "#0A0A0A"], dark: ["#FAFAFA", "#0A0A0A", "#0A0A0A", "#FAFAFA"] } },
];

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
  light: { primary: "#455A64", onPrimary: "#FFFFFF", secondary: "#37474F", onSecondary: "#FFFFFF", secondaryContainer: "#CFD8DC", onSecondaryContainer: "#000000", tertiary: "#607D8B" },
  dark: { primary: "#B0BEC5", onPrimary: "#000000", secondary: "#9E9E9E", onSecondary: "#000000", secondaryContainer: "#424242", onSecondaryContainer: "#FFFFFF", tertiary: "#90A4AE" },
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
    ? { primary: hexFromArgb(m.primary), onPrimary: hexFromArgb(m.onPrimary), secondary: hexFromArgb(m.secondary), onSecondary: hexFromArgb(m.onSecondary), secondaryContainer: hexFromArgb(m.secondaryContainer), onSecondaryContainer: hexFromArgb(m.onSecondaryContainer), tertiary: hexFromArgb(m.tertiary) }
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
    "--on-secondary": s.onSecondary, // the add button (Fab) icon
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
    ...sidebarVars(accent, mode),
  };
}

const mix = (a: string, b: string, amount: number) => { const [x, y] = [channels(a), channels(b)]; return toHex(x.map((c, i) => c * amount + y[i] * (1 - amount))); };

// The sidebar's colours: Cashew's (the page's own) unless the accent is one of the old palettes, which paints the
// sidebar in that palette's colours. Always returned, so switching away from a palette resets them.
function sidebarVars(accent: string, mode: Mode): Record<string, string> {
  const colors = PALETTE_ACCENTS.find((p) => p.accent === accent.toUpperCase())?.sidebar[mode];
  if (!colors) {
    return {
      "--sb-bg": "var(--bg)", "--sb-text": "var(--text)", "--sb-active-bg": "var(--container)", "--sb-active-text": "var(--on-container)",
      "--sb-muted": "var(--text-muted)", "--sb-dim": "var(--text-muted)", "--sb-icon": "var(--secondary)", "--sb-danger": "var(--danger)",
      "--sb-divider": "var(--sb-border)", "--sb-hover": "color-mix(in oklab, var(--text) 6%, transparent)", "--sb-input-bg": "var(--surface-2)",
    };
  }
  const [bg, text, activeBg, activeText] = colors;
  // Hover and the search field shade the background away from the text, so the text keeps (or gains) contrast.
  const away = luminance(text) > luminance(bg) ? "#000000" : "#FFFFFF";
  return {
    "--sb-bg": bg, "--sb-text": text, "--sb-active-bg": activeBg, "--sb-active-text": activeText,
    "--sb-muted": text, "--sb-dim": text, "--sb-icon": text, "--sb-danger": text, // the old palettes have no room for a fainter shade
    "--sb-border": bg, "--sb-divider": mix(text, bg, 0.2), "--sb-hover": mix(away, bg, 0.1), "--sb-input-bg": mix(away, bg, 0.14),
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
