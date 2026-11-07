// The signed-in account's display settings for plain formatting functions that can't use a hook (formatMoney, dates),
// set by components/DisplayProvider.tsx in the browser. No "use client", so server code (API routes) can import the
// formatters too; on the server the defaults apply. ponytail: amounts and dates render after their data loads in the
// browser, so the server never shows a differently formatted one; use useDisplay() for anything rendered on the server.
import { DATE_LOCALE, DISPLAY_DEFAULTS, formatPercent, type DisplayPrefs } from "./display";

// hideAmounts: the eye button's choice on this device (not saved with the account).
export type Display = DisplayPrefs & { currency: string; dateFormat: string; timeFormat: string; hideAmounts?: boolean };
export const DEFAULT_DISPLAY: Display = { ...DISPLAY_DEFAULTS, currency: "INR", dateFormat: "DD/MM/YYYY", timeFormat: "24h" };

let current: Display = DEFAULT_DISPLAY;
export const currentDisplay = () => current;
export function setCurrentDisplay(value: Display) {
  if (typeof window !== "undefined") current = value;
}

// The header's currency picker, for a currency the app doesn't hold: amounts keep their own currency in the database
// and convert for display only. Rates are per 1 USD (lib/fx.ts). Without a rate an amount stays as it is.
let view: { code: string; rates: Record<string, number> } | null = null;
export function setViewCurrency(code: string | null, rates: Record<string, number> = {}) {
  view = code ? { code, rates } : null;
}
export function inViewCurrency(amount: number, from: string) {
  const fromRate = view?.rates[from];
  const toRate = view?.rates[view.code];
  if (!view || from === view.code || !fromRate || !toRate) return { amount, currency: from };
  return { amount: (amount / fromRate) * toRate, currency: view.code };
}

// The language whose day-month order the date format uses, and the 12/24-hour choice, for toLocale*String calls.
export const dateLocale = () => DATE_LOCALE[current.dateFormat as keyof typeof DATE_LOCALE] ?? DATE_LOCALE["DD/MM/YYYY"];
export const hour12 = () => current.timeFormat === "12h";

// A share as a percentage with the chosen precision (Settings > Preferences > Formatting): 0.1234 -> "12%".
export const percent = (fraction: number) => formatPercent(fraction, current);
