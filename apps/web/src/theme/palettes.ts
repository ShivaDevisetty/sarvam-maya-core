// Two-tone colour palettes: each re-themes the sidebar (colour 1) and the main area (colour 2) together.
// `swatch` is the reference pair; the other values are tints/shades of it chosen for readable contrast
// (checked by palettes.check.ts: WCAG AA across every light/dark variant). Where a brand colour can't carry white button
// text at 4.5:1, the main-area accent is a slightly deeper shade of it (True Pink #E0133C, Wild Strawberry #D6336F,
// WhatsApp teal #0F7A6E, Claude clay #B85C3C, Databricks red #D92A17); swatches, sidebars and pills stay exact.
// `edge` (optional) is the palette's own card border tint, used in light mode for the Neumorphism 2.0 hairline.
// No React here, so the settings API can validate against it.

export type Mode = "light" | "dark";
export type ThemePref = "light" | "dark" | "system";

export interface ZoneTokens {
  main: {
    bg: string; // page background of the middle area
    text: string; // main text + icons
    accent: string; // buttons, active settings-nav item, toggles, focus, selected states
    onAccent: string; // text/icons on top of accent
    accent2: string; // charts, badges, secondary highlights
  };
  sidebar: {
    bg: string; // sidebar background (gradient is derived from this)
    text: string; // nav labels, icons, "Personal Dashboard", Admin footer
    activeBg: string; // selected nav item pill
    activeText: string; // text/icon inside the selected pill
  };
}

export interface Palette { id: string; name: string; swatch: [string, string]; light: ZoneTokens; dark: ZoneTokens; edge?: string }

export const PALETTES: Palette[] = [
  { id: "tiffany-darkgray", name: "Tiffany × Dark Gray", swatch: ["#21F1A8", "#171717"],
    light: { main:    { bg: "#EFFCF6", text: "#171717", accent: "#171717", onAccent: "#21F1A8", accent2: "#21F1A8" },
             sidebar: { bg: "#171717", text: "#F2FDF8", activeBg: "#21F1A8", activeText: "#171717" } },
    dark:  { main:    { bg: "#171717", text: "#F2FDF8", accent: "#21F1A8", onAccent: "#171717", accent2: "#8FF7D2" },
             sidebar: { bg: "#21F1A8", text: "#171717", activeBg: "#171717", activeText: "#21F1A8" } } },

  { id: "truepink-chillwhite", name: "True Pink × Chill White", swatch: ["#FD1843", "#FFF9FA"],
    light: { main:    { bg: "#FFF9FA", text: "#2B0710", accent: "#E0133C", onAccent: "#FFFFFF", accent2: "#FF8FA4" },
             sidebar: { bg: "#FD1843", text: "#FFF9FA", activeBg: "#FFF9FA", activeText: "#FD1843" } },
    dark:  { main:    { bg: "#1F0A0F", text: "#FFF9FA", accent: "#E0133C", onAccent: "#FFFFFF", accent2: "#FF8FA4" },
             sidebar: { bg: "#FD1843", text: "#FFF9FA", activeBg: "#FFF9FA", activeText: "#FD1843" } } },

  { id: "violet-cyberlime", name: "Charcoal Violet × Cyber Lime", swatch: ["#3C1A47", "#B6FF00"],
    light: { main:    { bg: "#FBFFF0", text: "#3C1A47", accent: "#3C1A47", onAccent: "#B6FF00", accent2: "#B6FF00" },
             sidebar: { bg: "#3C1A47", text: "#F4FFE0", activeBg: "#B6FF00", activeText: "#3C1A47" } },
    dark:  { main:    { bg: "#3C1A47", text: "#F4FFE0", accent: "#B6FF00", onAccent: "#3C1A47", accent2: "#D9FF7A" },
             sidebar: { bg: "#B6FF00", text: "#3C1A47", activeBg: "#3C1A47", activeText: "#B6FF00" } } },

  { id: "cyprus-sand", name: "Cyprus × Sand", swatch: ["#004741", "#F0EDE4"],
    light: { main:    { bg: "#F0EDE4", text: "#0F2B28", accent: "#004741", onAccent: "#F0EDE4", accent2: "#5E8F89" },
             sidebar: { bg: "#004741", text: "#F0EDE4", activeBg: "#F0EDE4", activeText: "#004741" } },
    dark:  { main:    { bg: "#004741", text: "#F0EDE4", accent: "#F0EDE4", onAccent: "#004741", accent2: "#9CC5BF" },
             sidebar: { bg: "#F0EDE4", text: "#004741", activeBg: "#004741", activeText: "#F0EDE4" } } },

  { id: "limesprout-canopy", name: "Lime Sprout × Fresh Canopy", swatch: ["#E4FD97", "#2D3E2C"],
    light: { main:    { bg: "#F8FEE3", text: "#2D3E2C", accent: "#2D3E2C", onAccent: "#E4FD97", accent2: "#A9C95A" },
             sidebar: { bg: "#2D3E2C", text: "#E4FD97", activeBg: "#E4FD97", activeText: "#2D3E2C" } },
    dark:  { main:    { bg: "#2D3E2C", text: "#F4FEDA", accent: "#E4FD97", onAccent: "#2D3E2C", accent2: "#A9C95A" },
             sidebar: { bg: "#E4FD97", text: "#2D3E2C", activeBg: "#2D3E2C", activeText: "#E4FD97" } } },

  { id: "milky-mantis", name: "Milky × Mantis", swatch: ["#FFFDF1", "#59C749"],
    light: { main:    { bg: "#FFFDF1", text: "#1E3A1A", accent: "#59C749", onAccent: "#14290F", accent2: "#2E7A24" },
             sidebar: { bg: "#59C749", text: "#10240C", activeBg: "#FFFDF1", activeText: "#2E7A24" } },
    dark:  { main:    { bg: "#15230F", text: "#FFFDF1", accent: "#59C749", onAccent: "#0E1A0B", accent2: "#A6E39C" },
             sidebar: { bg: "#59C749", text: "#10240C", activeBg: "#FFFDF1", activeText: "#2E7A24" } } },

  { id: "turmeric-malt", name: "Turmeric × Malt", swatch: ["#FFBE0B", "#2A2312"],
    light: { main:    { bg: "#FFF8E6", text: "#2A2312", accent: "#FFBE0B", onAccent: "#2A2312", accent2: "#8A6A12" },
             sidebar: { bg: "#2A2312", text: "#FFBE0B", activeBg: "#FFBE0B", activeText: "#2A2312" } },
    dark:  { main:    { bg: "#2A2312", text: "#FFF4D6", accent: "#FFBE0B", onAccent: "#2A2312", accent2: "#FFD869" },
             sidebar: { bg: "#FFBE0B", text: "#2A2312", activeBg: "#2A2312", activeText: "#FFBE0B" } } },

  { id: "silver-moss", name: "Silver × Luminous Moss", swatch: ["#141414", "#2BEE34"],
    light: { main:    { bg: "#F3FEF3", text: "#141414", accent: "#141414", onAccent: "#2BEE34", accent2: "#2BEE34" },
             sidebar: { bg: "#141414", text: "#2BEE34", activeBg: "#2BEE34", activeText: "#141414" } },
    dark:  { main:    { bg: "#141414", text: "#EFFFF0", accent: "#2BEE34", onAccent: "#141414", accent2: "#8CF590" },
             sidebar: { bg: "#2BEE34", text: "#141414", activeBg: "#141414", activeText: "#2BEE34" } } },

  { id: "skintone-bridal", name: "Skin Tone × Bridal", swatch: ["#FFC6A8", "#741A2F"],
    light: { main:    { bg: "#FFF1EA", text: "#3E0E19", accent: "#741A2F", onAccent: "#FFC6A8", accent2: "#E08A9C" },
             sidebar: { bg: "#741A2F", text: "#FFC6A8", activeBg: "#FFC6A8", activeText: "#741A2F" } },
    dark:  { main:    { bg: "#741A2F", text: "#FFE9DD", accent: "#FFC6A8", onAccent: "#741A2F", accent2: "#E08A9C" },
             sidebar: { bg: "#FFC6A8", text: "#741A2F", activeBg: "#741A2F", activeText: "#FFC6A8" } } },

  { id: "ghost-persian", name: "Ghost × Persian", swatch: ["#F7F7FF", "#27187E"],
    light: { main:    { bg: "#F7F7FF", text: "#1A1054", accent: "#27187E", onAccent: "#FFFFFF", accent2: "#8F85F0" },
             sidebar: { bg: "#27187E", text: "#F7F7FF", activeBg: "#F7F7FF", activeText: "#27187E" } },
    dark:  { main:    { bg: "#27187E", text: "#F7F7FF", accent: "#F7F7FF", onAccent: "#27187E", accent2: "#B3ACF7" },
             sidebar: { bg: "#F7F7FF", text: "#27187E", activeBg: "#27187E", activeText: "#F7F7FF" } } },

  { id: "peachfuzz-slate", name: "Peach Fuzz × Slate Gray", swatch: ["#FEDAB8", "#203C3D"],
    light: { main:    { bg: "#FFF4E9", text: "#203C3D", accent: "#203C3D", onAccent: "#FEDAB8", accent2: "#E9A870" },
             sidebar: { bg: "#203C3D", text: "#FEDAB8", activeBg: "#FEDAB8", activeText: "#203C3D" } },
    dark:  { main:    { bg: "#203C3D", text: "#FEEBD8", accent: "#FEDAB8", onAccent: "#203C3D", accent2: "#7FA9A9" },
             sidebar: { bg: "#FEDAB8", text: "#203C3D", activeBg: "#203C3D", activeText: "#FEDAB8" } } },

  { id: "cloud-strawberry", name: "Cloud Dancer × Wild Strawberry", swatch: ["#F0EEE9", "#F15596"],
    light: { main:    { bg: "#F0EEE9", text: "#3A1426", accent: "#D6336F", onAccent: "#FFFFFF", accent2: "#B8336B" },
             sidebar: { bg: "#F15596", text: "#FFFFFF", activeBg: "#F0EEE9", activeText: "#B8336B" } },
    dark:  { main:    { bg: "#1E1519", text: "#F0EEE9", accent: "#D6336F", onAccent: "#FFFFFF", accent2: "#F7A3C5" },
             sidebar: { bg: "#F15596", text: "#FFFFFF", activeBg: "#F0EEE9", activeText: "#B8336B" } } },

  { id: "royal-peach", name: "Royal × Peach", swatch: ["#542A52", "#FB9B8A"],
    light: { main:    { bg: "#FFF1EE", text: "#2E1530", accent: "#542A52", onAccent: "#FFE3DD", accent2: "#FB9B8A" },
             sidebar: { bg: "#542A52", text: "#FB9B8A", activeBg: "#FB9B8A", activeText: "#542A52" } },
    dark:  { main:    { bg: "#542A52", text: "#FFE9E4", accent: "#FB9B8A", onAccent: "#2A1529", accent2: "#D7A3D4" },
             sidebar: { bg: "#FB9B8A", text: "#542A52", activeBg: "#542A52", activeText: "#FB9B8A" } } },

  { id: "coral-teal", name: "Coral × Teal", swatch: ["#FF6B54", "#14B8A6"],
    light: { main:    { bg: "#FFF3F0", text: "#102A28", accent: "#FF6B54", onAccent: "#1A0A06", accent2: "#14B8A6" },
             sidebar: { bg: "#14B8A6", text: "#062B27", activeBg: "#FF6B54", activeText: "#1A0A06" } },
    dark:  { main:    { bg: "#0B2A27", text: "#EAF7F5", accent: "#FF6B54", onAccent: "#1A0A06", accent2: "#14B8A6" },
             sidebar: { bg: "#FF6B54", text: "#1A0A06", activeBg: "#0B2A27", activeText: "#FF6B54" } } },

  { id: "navy-orange", name: "Navy × Orange", swatch: ["#14213D", "#FF6B35"],
    light: { main:    { bg: "#FFF4EE", text: "#14213D", accent: "#FF6B35", onAccent: "#14213D", accent2: "#14213D" },
             sidebar: { bg: "#14213D", text: "#F1F4FA", activeBg: "#FF6B35", activeText: "#14213D" } },
    dark:  { main:    { bg: "#14213D", text: "#F1F4FA", accent: "#FF6B35", onAccent: "#14213D", accent2: "#6E8CCB" },
             sidebar: { bg: "#FF6B35", text: "#14213D", activeBg: "#14213D", activeText: "#FF6B35" } } },

  { id: "magenta-yellow", name: "Magenta × Yellow", swatch: ["#D6249F", "#FFD23F"],
    light: { main:    { bg: "#FFFBEA", text: "#3A0A2B", accent: "#D6249F", onAccent: "#FFFFFF", accent2: "#E0A800" },
             sidebar: { bg: "#D6249F", text: "#FFFFFF", activeBg: "#FFD23F", activeText: "#3A0A2B" } },
    dark:  { main:    { bg: "#2A0A22", text: "#FFF6D6", accent: "#D6249F", onAccent: "#FFFFFF", accent2: "#FFD23F" },
             sidebar: { bg: "#FFD23F", text: "#3A0A2B", activeBg: "#D6249F", activeText: "#FFFFFF" } } },

  { id: "emerald-lavender", name: "Emerald × Lavender", swatch: ["#087F5B", "#BFA2DB"],
    light: { main:    { bg: "#F7F2FC", text: "#0E2A20", accent: "#087F5B", onAccent: "#FFFFFF", accent2: "#BFA2DB" },
             sidebar: { bg: "#087F5B", text: "#FFFFFF", activeBg: "#BFA2DB", activeText: "#0E2A20" } },
    dark:  { main:    { bg: "#0A2A20", text: "#F3ECFA", accent: "#BFA2DB", onAccent: "#1E1230", accent2: "#2FBF8F" },
             sidebar: { bg: "#BFA2DB", text: "#1E1230", activeBg: "#087F5B", activeText: "#FFFFFF" } } },

  { id: "jetblack-orchid", name: "Jet Black × Orchid", swatch: ["#1D1D1D", "#E5BDDF"],
    light: { main:    { bg: "#FBF3FA", text: "#1D1D1D", accent: "#1D1D1D", onAccent: "#E5BDDF", accent2: "#C78FBF" },
             sidebar: { bg: "#1D1D1D", text: "#E5BDDF", activeBg: "#E5BDDF", activeText: "#1D1D1D" } },
    dark:  { main:    { bg: "#1D1D1D", text: "#F7ECF5", accent: "#E5BDDF", onAccent: "#1D1D1D", accent2: "#B37FAB" },
             sidebar: { bg: "#E5BDDF", text: "#1D1D1D", activeBg: "#1D1D1D", activeText: "#E5BDDF" } } },

  { id: "wineash-turquoise", name: "Wine Ash × Turquoise", swatch: ["#32292F", "#99E1D9"],
    light: { main:    { bg: "#F0FAF9", text: "#32292F", accent: "#32292F", onAccent: "#99E1D9", accent2: "#5FB8AE" },
             sidebar: { bg: "#32292F", text: "#99E1D9", activeBg: "#99E1D9", activeText: "#32292F" } },
    dark:  { main:    { bg: "#32292F", text: "#EEF9F8", accent: "#99E1D9", onAccent: "#32292F", accent2: "#C9B7C2" },
             sidebar: { bg: "#99E1D9", text: "#32292F", activeBg: "#32292F", activeText: "#99E1D9" } } },

  // ---- Brand-inspired combos (sidebar/brand × pill), each with its own card edge tint ----
  { id: "teal-mint", name: "Teal × Mint", swatch: ["#128C7E", "#25D366"], edge: "rgba(18, 140, 126, 0.12)",
    light: { main:    { bg: "#FFFFFF", text: "#0B2E2A", accent: "#0F7A6E", onAccent: "#FFFFFF", accent2: "#25D366" },
             sidebar: { bg: "#128C7E", text: "#FFFFFF", activeBg: "#25D366", activeText: "#062B21" } },
    dark:  { main:    { bg: "#0B1F1C", text: "#E8F7F4", accent: "#25D366", onAccent: "#062B21", accent2: "#5FD1C0" },
             sidebar: { bg: "#128C7E", text: "#FFFFFF", activeBg: "#25D366", activeText: "#062B21" } } },

  { id: "purple-indigo", name: "Purple × Indigo", swatch: ["#464EB8", "#6264A7"], edge: "rgba(70, 78, 184, 0.10)",
    light: { main:    { bg: "#F5F5F5", text: "#1B1D4A", accent: "#464EB8", onAccent: "#FFFFFF", accent2: "#6264A7" },
             sidebar: { bg: "#464EB8", text: "#FFFFFF", activeBg: "#6264A7", activeText: "#FFFFFF" } },
    dark:  { main:    { bg: "#1B1C3A", text: "#EDEEFB", accent: "#9EA3F0", onAccent: "#1B1C3A", accent2: "#B7B9E8" },
             sidebar: { bg: "#464EB8", text: "#FFFFFF", activeBg: "#6264A7", activeText: "#FFFFFF" } } },

  { id: "mint-slate", name: "Mint × Dark Slate", swatch: ["#10A37F", "#202123"], edge: "rgba(16, 163, 127, 0.15)",
    light: { main:    { bg: "#F7F7F8", text: "#202123", accent: "#202123", onAccent: "#FFFFFF", accent2: "#10A37F" },
             sidebar: { bg: "#10A37F", text: "#FFFFFF", activeBg: "#202123", activeText: "#FFFFFF" } },
    dark:  { main:    { bg: "#202123", text: "#ECECF1", accent: "#10A37F", onAccent: "#04120E", accent2: "#6EE7C7" },
             sidebar: { bg: "#10A37F", text: "#FFFFFF", activeBg: "#202123", activeText: "#FFFFFF" } } },

  { id: "terracotta-cream", name: "Terracotta × Cream", swatch: ["#D97756", "#FBF0DF"], edge: "rgba(217, 119, 86, 0.08)",
    light: { main:    { bg: "#F9F6F0", text: "#2B1C14", accent: "#B85C3C", onAccent: "#FFFFFF", accent2: "#D97756" },
             sidebar: { bg: "#D97756", text: "#FFFFFF", activeBg: "#FBF0DF", activeText: "#7A3A22" } },
    dark:  { main:    { bg: "#262019", text: "#F5EDE3", accent: "#E08B6D", onAccent: "#1F140E", accent2: "#FBF0DF" },
             sidebar: { bg: "#D97756", text: "#FFFFFF", activeBg: "#FBF0DF", activeText: "#7A3A22" } } },

  { id: "slate-emerald", name: "Slate × Emerald", swatch: ["#0F172A", "#10A37F"], edge: "rgba(15, 23, 42, 0.08)",
    light: { main:    { bg: "#F9F9F9", text: "#0F172A", accent: "#0F172A", onAccent: "#FFFFFF", accent2: "#10A37F" },
             sidebar: { bg: "#0F172A", text: "#F9F9F9", activeBg: "#10A37F", activeText: "#04120E" } },
    dark:  { main:    { bg: "#0F172A", text: "#E2E8F0", accent: "#10A37F", onAccent: "#04120E", accent2: "#34D399" },
             sidebar: { bg: "#1E293B", text: "#E2E8F0", activeBg: "#10A37F", activeText: "#04120E" } } },

  { id: "alpine-lavender", name: "Alpine × Lavender", swatch: ["#0C6A50", "#BFA2DB"], edge: "rgba(12, 106, 80, 0.05)",
    light: { main:    { bg: "#FDFBF2", text: "#0E2A20", accent: "#0C6A50", onAccent: "#FFFFFF", accent2: "#BFA2DB" },
             sidebar: { bg: "#0C6A50", text: "#FDFBF2", activeBg: "#BFA2DB", activeText: "#1E1230" } },
    dark:  { main:    { bg: "#0A2A20", text: "#F3ECFA", accent: "#BFA2DB", onAccent: "#1E1230", accent2: "#3FB58F" },
             sidebar: { bg: "#0C6A50", text: "#FDFBF2", activeBg: "#BFA2DB", activeText: "#1E1230" } } },

  { id: "azure-seafoam", name: "Azure Blue × Seafoam", swatch: ["#0078D4", "#00BCF2"], edge: "rgba(0, 120, 212, 0.12)",
    light: { main:    { bg: "#F3F2F1", text: "#201F1E", accent: "#0078D4", onAccent: "#FFFFFF", accent2: "#00BCF2" },
             sidebar: { bg: "#0078D4", text: "#FFFFFF", activeBg: "#00BCF2", activeText: "#002B45" } },
    dark:  { main:    { bg: "#0F1B2D", text: "#F3F2F1", accent: "#3AA0F3", onAccent: "#06162A", accent2: "#00BCF2" },
             sidebar: { bg: "#0078D4", text: "#FFFFFF", activeBg: "#00BCF2", activeText: "#002B45" } } },

  { id: "squidink-orange", name: "Squid Ink × Orange", swatch: ["#232F3E", "#FF9900"], edge: "rgba(35, 47, 62, 0.10)",
    light: { main:    { bg: "#FAFAFA", text: "#0F1111", accent: "#FF9900", onAccent: "#0F1111", accent2: "#232F3E" },
             sidebar: { bg: "#232F3E", text: "#FFFFFF", activeBg: "#FF9900", activeText: "#232F3E" } },
    dark:  { main:    { bg: "#161E2A", text: "#F3F4F6", accent: "#FF9900", onAccent: "#0F1111", accent2: "#8DA2BB" },
             sidebar: { bg: "#232F3E", text: "#FFFFFF", activeBg: "#FF9900", activeText: "#232F3E" } } },

  { id: "glacier-blue", name: "Glacier Ice × Blue", swatch: ["#29B6F6", "#0056B3"], edge: "rgba(41, 182, 246, 0.15)",
    light: { main:    { bg: "#F4FAFC", text: "#0B2540", accent: "#0056B3", onAccent: "#FFFFFF", accent2: "#29B6F6" },
             sidebar: { bg: "#29B6F6", text: "#05324A", activeBg: "#0056B3", activeText: "#FFFFFF" } },
    dark:  { main:    { bg: "#0A1A2B", text: "#E6F6FD", accent: "#29B6F6", onAccent: "#05324A", accent2: "#5C9EE6" },
             sidebar: { bg: "#29B6F6", text: "#05324A", activeBg: "#0056B3", activeText: "#FFFFFF" } } },

  { id: "brick-amber", name: "Brick Red × Amber", swatch: ["#FF3621", "#FF9900"], edge: "rgba(255, 54, 33, 0.08)",
    light: { main:    { bg: "#FFF9F8", text: "#2A0A06", accent: "#D92A17", onAccent: "#FFFFFF", accent2: "#FF9900" },
             sidebar: { bg: "#FF3621", text: "#FFFFFF", activeBg: "#FF9900", activeText: "#2A0A04" } },
    dark:  { main:    { bg: "#241310", text: "#FFF1EE", accent: "#FF5A45", onAccent: "#1A0503", accent2: "#FF9900" },
             sidebar: { bg: "#FF3621", text: "#FFFFFF", activeBg: "#FF9900", activeText: "#2A0A04" } } },

  { id: "black-white", name: "Black × White", swatch: ["#0A0A0A", "#FFFFFF"],
    light: { main:    { bg: "#FFFFFF", text: "#0A0A0A", accent: "#0A0A0A", onAccent: "#FFFFFF", accent2: "#737373" },
             sidebar: { bg: "#0A0A0A", text: "#FFFFFF", activeBg: "#FFFFFF", activeText: "#0A0A0A" } },
    dark:  { main:    { bg: "#0A0A0A", text: "#FAFAFA", accent: "#FAFAFA", onAccent: "#0A0A0A", accent2: "#A3A3A3" },
             sidebar: { bg: "#FAFAFA", text: "#0A0A0A", activeBg: "#0A0A0A", activeText: "#FAFAFA" } } },
];

export const DEFAULT_PALETTE = "cyprus-sand";
export const PALETTE_IDS = PALETTES.map((p) => p.id);
export const THEME_PREFS: ThemePref[] = ["light", "dark", "system"];

export const findPalette = (id: string | null | undefined) => PALETTES.find((p) => p.id === id) ?? PALETTES.find((p) => p.id === DEFAULT_PALETTE)!;
export const toThemePref = (value: unknown): ThemePref => (THEME_PREFS as unknown[]).includes(value) ? (value as ThemePref) : "system";

// ---- Accent colour override (Settings > Appearance > Accent colour) ----
// Optional, per account: replaces the palette's main-area accent in both modes. Null = use the palette's accent.
export const ACCENT_PRESETS = ["#004741", "#087F5B", "#14B8A6", "#2B8FFF", "#14213D", "#FF6B35", "#FFBE0B", "#E0133C", "#D6336F", "#741A2F", "#59C749", "#32292F"];

export const isHexColor = (value: unknown): value is string => typeof value === "string" && /^#[0-9a-fA-F]{6}$/.test(value);

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

// Text/icon colour on top of any accent: whichever of near-white or near-black reads better (WCAG contrast).
export function onAccentFor(hex: string) {
  const l = luminance(hex);
  return 1.05 / (l + 0.05) >= (l + 0.05) / (luminance("#141414") + 0.05) ? "#FFFFFF" : "#141414";
}
