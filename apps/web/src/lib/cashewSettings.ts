// Money > Budget is Cashew (ADR 0007), served from this site, so it shares this site's localStorage. Cashew keeps its
// settings there as Flutter's shared_preferences does: key "flutter.userSettings", a JSON string holding the settings
// JSON. withAppLook puts the app's look into them before Budget loads; Cashew fills in any setting it doesn't find.
// No "@/" imports: cashewSettings.check.ts runs under plain ts-node.
import { DEFAULT_ACCENT, isHexColor, toPalette, toThemePref } from "../theme/palettes";

export const CASHEW_SETTINGS_KEY = "flutter.userSettings";

// The app's languages (Settings > Preferences) that Cashew also has; others (Kannada) follow the browser.
const CASHEW_LOCALES = ["en", "te", "ta", "ml"];

export type AppLook = { palette: string; theme: string; accent: string | null; language: string };

export function withAppLook(stored: string | null, look: AppLook): string {
  let settings: Record<string, unknown> = {};
  try {
    const parsed = JSON.parse(JSON.parse(stored ?? "null"));
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) settings = parsed;
  } catch { /* missing or unreadable: Cashew uses its defaults for everything else */ }
  const style = toPalette(look.palette);
  const accent = isHexColor(look.accent) ? look.accent : DEFAULT_ACCENT;
  Object.assign(settings, {
    accentColor: `0xff${accent.slice(1).toLowerCase()}`, // Cashew's toHexString
    accentSystemColor: false,
    materialYou: style !== "standard",
    forceFullDarkBackground: style === "material-you-black",
    theme: toThemePref(look.theme),
    font: "Metropolis",
    locale: CASHEW_LOCALES.includes(look.language) ? look.language : "System",
  });
  return JSON.stringify(JSON.stringify(settings));
}
