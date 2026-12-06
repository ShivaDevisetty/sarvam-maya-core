// What an account may change about itself (ADR 0028; PATCH /api/account): its name, region, formats and appearance, and
// nothing else. A body with any other key is refused whole, so role, email, status, sessions and passwords can't ride
// along with a name. Relative imports only (check:account).
import { CURRENCIES, DATE_FORMATS, ICON_COLORS, NUMBER_FORMATS, TIME_FORMATS, type DisplayPrefs } from "./display";
import { ICON_STYLES } from "../components/icons/solarIcons";
import { isHexColor, THEME_PREFS } from "../theme/palettes";

export const PROFILE_FIELDS = ["name", "nickname", "country", "timezone", "currency", "dateFormat", "timeFormat", "theme", "accentColor"] as const;
type Field = (typeof PROFILE_FIELDS)[number];
export type ProfilePatch = Partial<Record<Field, string | null>>;

// Letters, marks, digits and punctuation of any language; no control, zero-width or direction-changing characters, which
// could make one name look like another's.
// The joiners (U+200C, U+200D) that Indic, Arabic and Persian names are written with may follow a letter of such a script.
const plainText = (value: unknown, max: number): value is string =>
  typeof value === "string" && value.trim().length <= max && !/[\p{C}\u2028\u2029]/u.test(value.replace(/(?<=[\p{L}\p{M}])(?<!\p{Script=Latin})[\u200c\u200d]/gu, ""));
function isTimezone(value: unknown): value is string {
  if (typeof value !== "string" || !/^[A-Za-z][A-Za-z0-9_+\-/]{0,63}$/.test(value)) return false;
  try { new Intl.DateTimeFormat("en", { timeZone: value }); return true; } catch { return false; }
}
const oneOf = (list: readonly unknown[]) => (value: unknown) => list.includes(value);

const RULES: Record<Field, { ok: (value: unknown) => boolean; error: string; clean?: (value: string) => string | null }> = {
  name: { ok: (v) => plainText(v, 80) && v.trim().length >= 2, error: "Enter your name (2 to 80 characters).", clean: (v) => v.trim().replace(/\s+/g, " ") },
  nickname: { ok: (v) => plainText(v, 60), error: "Use at most 60 characters for the display name.", clean: (v) => v.trim() || null },
  country: { ok: (v) => plainText(v, 60), error: "Use at most 60 characters for the country.", clean: (v) => v.trim() || null },
  timezone: { ok: isTimezone, error: "Choose a time zone from the list." },
  currency: { ok: oneOf(CURRENCIES), error: "Choose a currency from the list." },
  dateFormat: { ok: oneOf(DATE_FORMATS), error: "Choose a date format from the list." },
  timeFormat: { ok: oneOf(TIME_FORMATS), error: "Choose a time format from the list." },
  theme: { ok: oneOf(THEME_PREFS), error: "Choose light, dark or system." },
  accentColor: { ok: (v) => v === null || isHexColor(v as string), error: "Choose a colour from the list." },
};
const DISPLAY: Record<keyof DisplayPrefs, (value: unknown) => boolean> = {
  numberFormat: oneOf(NUMBER_FORMATS.map((f) => f.id)), shortNumbers: oneOf([true, false]), percentDecimals: oneOf([0, 1, 2]), firstDay: oneOf([-1, 0, 1, 6]),
  contrast: oneOf([true, false]), animations: oneOf(["all", "minimal", "off"]), countUp: oneOf([true, false]), compactHeader: oneOf([true, false]),
  direction: oneOf(["ltr", "rtl"]), iconStyle: oneOf(ICON_STYLES), iconColor: oneOf(ICON_COLORS),
};

export function profilePatch(body: unknown): { profile: ProfilePatch; display: Partial<DisplayPrefs> | null; error?: undefined } | { error: string } {
  if (!body || typeof body !== "object" || Array.isArray(body)) return { error: "Expected a JSON object" };
  const profile: ProfilePatch = {};
  let display: Partial<DisplayPrefs> | null = null;
  for (const [key, value] of Object.entries(body)) {
    if (key === "display") {
      if (!value || typeof value !== "object" || Array.isArray(value)) return { error: "Expected display settings" };
      for (const [name, choice] of Object.entries(value)) if (!Object.hasOwn(DISPLAY, name) || !DISPLAY[name as keyof DisplayPrefs](choice)) return { error: "Choose a display setting from the list." };
      display = value as Partial<DisplayPrefs>;
      continue;
    }
    if (!(PROFILE_FIELDS as readonly string[]).includes(key)) return { error: "That can't be changed here." };
    const rule = RULES[key as Field];
    if (!rule.ok(value)) return { error: rule.error };
    profile[key as Field] = value === null ? null : key === "accentColor" ? (value as string).toUpperCase() : rule.clean ? rule.clean(value as string) : (value as string);
  }
  return { profile, display };
}
