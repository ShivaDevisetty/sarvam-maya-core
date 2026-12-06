// How the whole app shows numbers, dates and motion (Settings > Preferences and Appearance):
// stored in User.preferences.display, next to User.currency / dateFormat / timeFormat.
// No "@/" imports: display.check.ts runs it under plain ts-node.
import { DEFAULT_ICON_STYLE, ICON_STYLES, type IconStyle } from "../components/icons/solarIcons";

// "auto" follows the currency (Indian lakh grouping for INR, 1,000.00 otherwise), as the app always did; the rest are
// Sarvix's number formats (setNumberFormat): thousands separator, decimal mark, and whether the symbol comes first.
export const NUMBER_FORMATS = [
  { id: "auto", group: ",", decimal: ".", symbolFirst: true },
  { id: "1,000.00", group: ",", decimal: ".", symbolFirst: true },
  { id: "1.000,00", group: ".", decimal: ",", symbolFirst: true },
  { id: "1 000,00", group: " ", decimal: ",", symbolFirst: true },
  { id: "1.000,00 $", group: ".", decimal: ",", symbolFirst: false },
  { id: "1 000,00 $", group: " ", decimal: ",", symbolFirst: false },
] as const;
export type NumberFormatId = (typeof NUMBER_FORMATS)[number]["id"];

export type Animations = "all" | "minimal" | "off"; // Appearance › Animations
// Appearance › Icon colour (ADR 0030): places in the app (navigation) in their module's hue, all in the text colour, or
// in the accent. Status icons keep their meaning colours in every mode.
export const ICON_COLORS = ["colorful", "monochrome", "adaptive"] as const;
export type IconColor = (typeof ICON_COLORS)[number];
export type FirstDay = -1 | 0 | 1 | 6; // -1: follow the language; 0 Sunday, 1 Monday, 6 Saturday

export type DisplayPrefs = {
  numberFormat: NumberFormatId;
  shortNumbers: boolean; // headline totals as 12.3K
  percentDecimals: 0 | 1 | 2;
  firstDay: FirstDay;
  contrast: boolean; // Accessibility's "Increase text contrast"
  animations: Animations;
  countUp: boolean; // numbers count up from 0
  compactHeader: boolean; // Sarvix's small header: the tinted bar from the start
  direction: "ltr" | "rtl"; // Region & Formats › Text direction (U14): the layout reads right to left
  iconStyle: IconStyle; // Appearance › Icon style: one of Solar's six (ADR 0030)
  iconColor: IconColor; // Appearance › Icon colour
};

export const DISPLAY_DEFAULTS: DisplayPrefs = {
  numberFormat: "auto", shortNumbers: false, percentDecimals: 0, firstDay: -1, contrast: false, animations: "all", countUp: true, compactHeader: false, direction: "ltr",
  iconStyle: DEFAULT_ICON_STYLE, iconColor: "colorful",
};

// Clean any stored or posted value; unknown fields are dropped and bad ones fall back.
export function toDisplayPrefs(value: unknown, fallback: DisplayPrefs = DISPLAY_DEFAULTS): DisplayPrefs {
  const v = (value && typeof value === "object" && !Array.isArray(value) ? value : {}) as Record<string, unknown>;
  const pick = <T,>(key: keyof DisplayPrefs, allowed: readonly T[]): T => (allowed.includes(v[key] as T) ? (v[key] as T) : (fallback[key] as T));
  return {
    numberFormat: pick("numberFormat", NUMBER_FORMATS.map((f) => f.id)),
    shortNumbers: pick("shortNumbers", [true, false]),
    percentDecimals: pick("percentDecimals", [0, 1, 2] as const),
    firstDay: pick("firstDay", [-1, 0, 1, 6] as const),
    contrast: pick("contrast", [true, false]),
    animations: pick("animations", ["all", "minimal", "off"] as const),
    countUp: pick("countUp", [true, false]),
    compactHeader: pick("compactHeader", [true, false]),
    direction: pick("direction", ["ltr", "rtl"] as const),
    iconStyle: pick("iconStyle", ICON_STYLES),
    iconColor: pick("iconColor", ICON_COLORS),
  };
}

// The account's regional settings (User columns), validated: the Settings API accepts only these.
export const CURRENCIES = ["INR", "USD", "EUR", "GBP", "AUD"] as const;
export const DATE_FORMATS = ["DD/MM/YYYY", "MM/DD/YYYY", "YYYY-MM-DD"] as const;
export const TIME_FORMATS = ["24h", "12h"] as const;
// The language whose day-month-year order each date format uses, so "25 Oct" and "Oct 25" follow it too.
export const DATE_LOCALE: Record<(typeof DATE_FORMATS)[number], string> = { "DD/MM/YYYY": "en-GB", "MM/DD/YYYY": "en-US", "YYYY-MM-DD": "en-CA" };

// A bill alert as the lock screen shows it: the bill and its due date in the account's date format, never the amount,
// which is shown only inside the app. `due` is a calendar day stored at UTC midnight.
export function billAlertText(name: string, due: Date, now: Date, dateFormat: string) {
  const days = Math.max(0, Math.ceil((due.getTime() - now.getTime()) / 86_400_000));
  const when = days === 0 ? "today" : days === 1 ? "tomorrow" : `in ${days} days`;
  const locale = DATE_LOCALE[dateFormat as keyof typeof DATE_LOCALE] ?? DATE_LOCALE["DD/MM/YYYY"];
  const date = due.toLocaleDateString(locale, { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "UTC" });
  return { title: `Sarvix Alert: ${name}`, body: `Due ${when}, ${date}. Open Sarvix to see the amount.` };
}

// The weekday weeks start on (0 Sunday … 6 Saturday): the chosen one, or the date format's own (US dates: Sunday).
export const weekStart = (firstDay: FirstDay, dateFormat: string): 0 | 1 | 6 => (firstDay !== -1 ? firstDay : dateFormat === "MM/DD/YYYY" ? 0 : 1);
// How many days a date is past the start of its week.
export const daysIntoWeek = (date: Date, start: number) => (date.getDay() - start + 7) % 7;

// An amount in the chosen number format, e.g. "$1,234.50", "1.234,50 €", "₹1,00,000.00" or (short) "$12.3K".
// `symbol` may be ""; `currency` picks the grouping when the format follows the currency.
// The eye button's mask for money while amounts are hidden on this device (components/ui/HideAmountsButton.tsx).
export const HIDDEN_AMOUNT = "••••";

// hideAmounts hides money only (a currency is given): counts, grams and the Settings examples stay readable.
export function formatAmount(amount: number, symbol: string, prefs: Pick<DisplayPrefs, "numberFormat" | "shortNumbers"> & { hideAmounts?: boolean }, opts: { short?: boolean; decimals?: number; currency?: string } = {}): string {
  const f = NUMBER_FORMATS.find((n) => n.id === prefs.numberFormat) ?? NUMBER_FORMATS[0];
  // Hidden: no digits and no sign, the symbol where this format puts it.
  if (prefs.hideAmounts && opts.currency) return !symbol ? HIDDEN_AMOUNT : f.symbolFirst ? `${symbol}${HIDDEN_AMOUNT}` : `${HIDDEN_AMOUNT} ${symbol}`;
  const abs = Math.abs(amount);
  let body: string;
  if (opts.short && prefs.shortNumbers && abs >= 10_000) {
    const [div, unit] = abs >= 1e9 ? [1e9, "B"] : abs >= 1e6 ? [1e6, "M"] : [1e3, "K"];
    body = (abs / div).toFixed(1).replace(/\.0$/, "").replace(".", f.decimal) + unit;
  } else {
    const [whole, frac] = abs.toFixed(opts.decimals ?? 2).split(".");
    const lakhs = f.id === "auto" && opts.currency === "INR";
    // Indian grouping: the last three digits, then pairs (1,00,000).
    const grouped = lakhs ? whole.replace(/(\d)(?=(\d{2})*\d{3}$)/g, `$1${f.group}`) : whole.replace(/\B(?=(\d{3})+(?!\d))/g, f.group);
    body = grouped + (frac ? f.decimal + frac : "");
  }
  const sign = amount < 0 ? "-" : "";
  if (!symbol) return sign + body;
  return f.symbolFirst ? `${sign}${symbol}${body}` : `${sign}${body} ${symbol}`;
}

// A share as a percentage with the chosen precision: 0.1234 -> "12%", "12.3%" or "12.34%" (the decimal mark follows
// the number format).
export function formatPercent(fraction: number, prefs: Pick<DisplayPrefs, "numberFormat" | "percentDecimals">): string {
  const f = NUMBER_FORMATS.find((n) => n.id === prefs.numberFormat) ?? NUMBER_FORMATS[0];
  return `${(fraction * 100).toFixed(prefs.percentDecimals).replace(".", f.decimal)}%`;
}
