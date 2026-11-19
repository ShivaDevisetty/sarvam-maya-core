// Settings › About, More, Settings, Activity Log and Backup run Cashew (ADR 0007; back since 2026-11-17, ADR 0019), served from this site, so it shares this site's localStorage. Cashew keeps its
// settings there as Flutter's shared_preferences does: key "flutter.userSettings", a JSON string holding the settings
// JSON. withAppLook puts the app's look into them before Budget loads; Cashew fills in any setting it doesn't find.
// No "@/" imports: cashewSettings.check.ts runs under plain ts-node.
import { DEFAULT_ACCENT, isHexColor, toPalette, toThemePref } from "../theme/palettes";
import { NUMBER_FORMATS, toDisplayPrefs } from "./display";

export const CASHEW_SETTINGS_KEY = "flutter.userSettings";

// The app's languages (Settings > Preferences) that Cashew also has; others (Kannada) follow the browser.
const CASHEW_LOCALES = ["en", "te", "ta", "ml"];

// display: User.preferences.display (lib/display.ts); timeFormat: User.timeFormat ("24h" | "12h").
export type AppLook = { palette: string; theme: string; accent: string | null; language: string; display?: unknown; timeFormat?: string };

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
  // The settings that moved from Cashew into the app (Settings > Preferences > Formatting and > Appearance).
  const d = toDisplayPrefs(look.display);
  const format = NUMBER_FORMATS.find((f) => f.id === d.numberFormat) ?? NUMBER_FORMATS[0];
  Object.assign(settings, {
    customNumberFormat: format.id !== "auto", // "auto": Cashew's own formatting for the currency
    numberFormatDelimiter: format.group,
    numberFormatDecimal: format.decimal,
    numberFormatCurrencyFirst: format.symbolFirst,
    shortNumberFormat: d.shortNumbers ? "compact" : null,
    percentagePrecision: d.percentDecimals,
    firstDayOfWeek: d.firstDay,
    use24HourFormat: look.timeFormat === "12h" ? "12-hour" : look.timeFormat === "24h" ? "24-hour" : "system",
    increaseTextContrast: d.contrast,
    appAnimations: ["all", "minimal", "off"].indexOf(d.animations), // Cashew's AppAnimations enum index
    numberCountUpAnimation: d.countUp,
    forceSmallHeader: d.compactHeader,
  });
  return JSON.stringify(JSON.stringify(settings));
}
