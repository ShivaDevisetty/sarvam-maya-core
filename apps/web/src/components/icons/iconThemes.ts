// Icon styles a user can pick in Settings > Appearance > Icons. No React here: the settings API imports this
// to validate the saved value. Only list styles that are implemented; see docs/icon-sources.md for why
// there is no Lottie style.
// "default" is the Two-colour pack since 2026-11-17 (the owner's choice); Rounded (Material, the earlier default) stays a choice.
export const ICON_THEME_IDS = ["default", "rounded", "lucide", "3d", "rive"] as const;
export type IconThemeId = (typeof ICON_THEME_IDS)[number];

export const ICON_THEMES: Record<IconThemeId, { label: string; description: string }> = {
  default: { label: "Two-colour", description: "Line icons in two colours: the text colour and your accent, which draws in on tap or hover." },
  rounded: { label: "Rounded", description: "Rounded Material icons." },
  lucide: { label: "Line", description: "Clean line icons (Lucide)." },
  "3d": { label: "3D Colorful", description: "Glossy 3D icons from 3dicons, with rounded icons where no 3D version exists." },
  rive: { label: "Rive Animated", description: "Icons that animate on hover or click, with rounded icons where no animated version exists." },
};

// Old or unknown saved values fall back to the default style.
export const toIconTheme = (value: unknown): IconThemeId => (ICON_THEME_IDS as readonly unknown[]).includes(value) ? (value as IconThemeId) : "default";
