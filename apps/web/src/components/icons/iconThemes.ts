// Icon styles a user can pick in Settings > Appearance > Icons. No React here: the settings API imports this
// to validate the saved value. Only list styles that are implemented; see docs/icon-sources.md for why
// there is no Lottie style.
export const ICON_THEME_IDS = ["default", "3d", "rive"] as const;
export type IconThemeId = (typeof ICON_THEME_IDS)[number];

export const ICON_THEMES: Record<IconThemeId, { label: string; description: string }> = {
  default: { label: "Default", description: "Clean line icons (Lucide)." },
  "3d": { label: "3D Colorful", description: "Glossy 3D icons from 3dicons, with line icons where no 3D version exists." },
  rive: { label: "Rive Animated", description: "Line icons that animate on hover or click, with static icons where no animated version exists." },
};

// Old or unknown saved values fall back to the default style.
export const toIconTheme = (value: unknown): IconThemeId => (ICON_THEME_IDS as readonly unknown[]).includes(value) ? (value as IconThemeId) : "default";
