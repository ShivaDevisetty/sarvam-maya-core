// The colour system: one accent colour seeds a Material 3 tonal-spot scheme (Material Color Utilities, Apache-2.0), and
// every CSS variable is one of its roles (MaterialDynamicColors). "Standard" keeps the neutral roles grey; "Material You"
// takes them from the accent, so backgrounds and cards are tinted; "full black" also makes the dark background black.
// The same mapping is in apps/mobile/lib/theme/palettes.dart and tokens.dart (ADR 0008). No React here, so the settings
// API can validate against it.
import { DynamicScheme, Hct, MaterialDynamicColors as R, SchemeTonalSpot, TonalPalette, argbFromHex, hexFromArgb, type DynamicColor } from "@material/material-color-utilities";

export type Mode = "light" | "dark";
export type ThemePref = "light" | "dark" | "system";

export const THEME_PREFS: ThemePref[] = ["light", "dark", "system"];
export const toThemePref = (value: unknown): ThemePref => (THEME_PREFS as unknown[]).includes(value) ? (value as ThemePref) : "system";

// Colour style, saved in User.palette (the column kept its old name). Old two-tone palette ids read as "standard".
export const PALETTE_IDS = ["standard", "material-you", "material-you-black"] as const;
export type PaletteId = (typeof PALETTE_IDS)[number];
export const DEFAULT_PALETTE: PaletteId = "standard";
export const toPalette = (value: unknown): PaletteId => (PALETTE_IDS as readonly unknown[]).includes(value) ? (value as PaletteId) : DEFAULT_PALETTE;

// The default accent (a deep blue) and the accent picker: HCT hues 140, 185, 235, 265, 290, 320, 20, 55 and 95 at
// chroma 52, tone 62. The same values are in palettes.dart.
export const DEFAULT_ACCENT = "#1B447A";
export const ACCENT_PRESETS = ["#66A54E", "#00A898", "#00A1D9", "#6595EC", "#928AEC", "#BD7DD7", "#E67372", "#DC7E2E", "#B29300"];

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

// Category colours, also used for To-Do lists: twelve HCT hues at chroma 44, tone 66, then a brown and a slate. Colours
// saved before (any #rrggbb) still work; these are only the picker's choices. The same values are in palettes.dart.
export const CATEGORY_COLORS = ["#7AAE64", "#53B287", "#31B1AF", "#50AAD8", "#7CA0E7", "#9E97E8", "#C28DD6", "#E8838A", "#E58959", "#D5933A", "#B4A137", "#E88669", "#94756C", "#818D97"];

export const isHexColor = (value: unknown): value is string => typeof value === "string" && /^#[0-9a-fA-F]{6}$/.test(value);

const channels = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const toHex = (rgb: number[]) => `#${rgb.map((c) => Math.round(c).toString(16).padStart(2, "0")).join("")}`.toUpperCase();

// Grey neutral palettes for the "standard" style: the accent colours buttons and selections, not the page.
const GREY = TonalPalette.fromHueAndChroma(0, 0);

// The Material 3 scheme for one accent, style and mode.
export function schemeFor(accentHex: string | null | undefined, palette: string, mode: Mode): DynamicScheme {
  const accent = isHexColor(accentHex) ? accentHex : DEFAULT_ACCENT;
  const base = new SchemeTonalSpot(Hct.fromInt(argbFromHex(accent)), mode === "dark", 0);
  if (toPalette(palette) !== "standard") return base;
  return new DynamicScheme({
    sourceColorArgb: base.sourceColorArgb, variant: base.variant, contrastLevel: 0, isDark: base.isDark,
    primaryPalette: base.primaryPalette, secondaryPalette: base.secondaryPalette, tertiaryPalette: base.tertiaryPalette,
    neutralPalette: GREY, neutralVariantPalette: GREY,
  });
}

// The CSS variables for one accent, style and mode, each a scheme role; applyPalette.ts sets them on <html>, and
// globals.css derives the rest.
export function schemeVars(accentHex: string | null | undefined, palette: string, mode: Mode): Record<string, string> {
  const accent = isHexColor(accentHex) ? accentHex : DEFAULT_ACCENT;
  const style = toPalette(palette);
  const light = mode === "light";
  const scheme = schemeFor(accent, style, mode);
  const role = (c: DynamicColor) => hexFromArgb(c.getArgb(scheme)).toUpperCase();
  const tonalButton = style === "standard" ? [R.secondaryContainer, R.onSecondaryContainer] : [R.primaryContainer, R.onPrimaryContainer];
  return {
    "--bg": style === "material-you-black" && !light ? "#000000" : role(R.surface),
    "--text": role(R.onSurface),
    "--text-muted": role(R.onSurfaceVariant),
    "--accent": role(R.primary),
    "--on-accent": role(R.onPrimary),
    "--accent-2": role(R.tertiary),
    "--secondary": role(R.secondary),
    "--on-secondary": role(R.onSecondary), // the add button (Fab) icon
    "--container": role(R.secondaryContainer),
    "--on-container": role(R.onSecondaryContainer),
    "--surface": role(light ? R.surfaceContainerLowest : R.surfaceContainer), // cards
    "--surface-2": role(R.surfaceContainerLow), // inputs, chips, inner panels
    "--surface-3": role(R.surfaceContainerHighest), // progress tracks, disabled buttons
    "--border": role(R.surfaceContainerHigh),
    "--btn-bg": role(tonalButton[0]),
    "--btn-fg": role(tonalButton[1]),
    "--sb-border": role(R.surfaceContainerHigh),
    // Phone navigation bar and its selected-item pill (Material 3's navigation bar roles).
    "--nav-bg": role(R.surfaceContainer),
    "--nav-indicator": role(R.secondaryContainer),
    // Shadows in light mode only; dark mode separates layers by tone.
    "--shadow-color": light ? "rgb(0 0 0 / 0.08)" : "transparent",
    ...sidebarVars(accent, mode),
  };
}

const mix = (a: string, b: string, amount: number) => { const [x, y] = [channels(a), channels(b)]; return toHex(x.map((c, i) => c * amount + y[i] * (1 - amount))); };

// The sidebar's colours: the page's own unless the accent is one of the old palettes, which paints the
// sidebar in that palette's colours. Always returned, so switching away from a palette resets them.
function sidebarVars(accent: string, mode: Mode): Record<string, string> {
  const colors = PALETTE_ACCENTS.find((p) => p.accent === accent.toUpperCase())?.sidebar[mode];
  if (!colors) {
    return {
      // A white card with a dark pill for the open page (the web layout, docs/pending.md, section C).
      "--sb-bg": "var(--surface)", "--sb-text": "var(--text)", "--sb-active-bg": "var(--text)", "--sb-active-text": "var(--bg)",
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
