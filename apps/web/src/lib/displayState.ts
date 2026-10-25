// The signed-in account's display settings for plain formatting functions that can't use a hook (formatMoney, dates),
// set by components/DisplayProvider.tsx in the browser. No "use client", so server code (API routes) can import the
// formatters too; on the server the defaults apply. ponytail: amounts and dates render after their data loads in the
// browser, so the server never shows a differently formatted one; use useDisplay() for anything rendered on the server.
import { DATE_LOCALE, DISPLAY_DEFAULTS, formatPercent, type DisplayPrefs } from "./display";

export type Display = DisplayPrefs & { currency: string; dateFormat: string; timeFormat: string };
export const DEFAULT_DISPLAY: Display = { ...DISPLAY_DEFAULTS, currency: "INR", dateFormat: "DD/MM/YYYY", timeFormat: "24h" };

let current: Display = DEFAULT_DISPLAY;
export const currentDisplay = () => current;
export function setCurrentDisplay(value: Display) {
  if (typeof window !== "undefined") current = value;
}

// The language whose day-month order the date format uses, and the 12/24-hour choice, for toLocale*String calls.
export const dateLocale = () => DATE_LOCALE[current.dateFormat as keyof typeof DATE_LOCALE] ?? DATE_LOCALE["DD/MM/YYYY"];
export const hour12 = () => current.timeFormat === "12h";

// A share as a percentage with the chosen precision (Settings > Preferences > Formatting): 0.1234 -> "12%".
export const percent = (fraction: number) => formatPercent(fraction, current);
