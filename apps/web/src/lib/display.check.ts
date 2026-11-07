// The app-wide display settings: cleaning stored values, and money and percentage formatting. Run: npm run check:display
import assert from "node:assert/strict";
import { DISPLAY_DEFAULTS, daysIntoWeek, formatAmount, formatPercent, toDisplayPrefs, weekStart } from "./display";

// Stored values are cleaned: unknown fields dropped, bad values fall back, good ones kept.
assert.deepEqual(toDisplayPrefs(null), DISPLAY_DEFAULTS);
assert.deepEqual(toDisplayPrefs({ numberFormat: "1.000,00", contrast: true, animations: "off", firstDay: 1, percentDecimals: 2, evil: "<script>" }),
  { ...DISPLAY_DEFAULTS, numberFormat: "1.000,00", contrast: true, animations: "off", firstDay: 1, percentDecimals: 2 });
assert.deepEqual(toDisplayPrefs({ numberFormat: "1;000", animations: "wild", firstDay: 3, percentDecimals: 5, countUp: "yes" }), DISPLAY_DEFAULTS);
assert.equal(DISPLAY_DEFAULTS.numberFormat, "auto");
// A patch keeps what it doesn't mention (the fallback).
assert.equal(toDisplayPrefs({ countUp: false }, { ...DISPLAY_DEFAULTS, contrast: true }).contrast, true);

// "Follow the currency" (the default) keeps Indian lakh grouping for rupees, as the app always did.
assert.equal(formatAmount(10000000, "₹", DISPLAY_DEFAULTS, { currency: "INR" }), "₹1,00,00,000.00");
assert.equal(formatAmount(123456.7, "₹", DISPLAY_DEFAULTS, { currency: "INR" }), "₹1,23,456.70");
// The eye button: money is masked; a plain number (grams, counts) isn't.
assert.equal(formatAmount(123456.7, "₹", { ...DISPLAY_DEFAULTS, hideAmounts: true }, { currency: "INR" }), "₹••••");
assert.equal(formatAmount(140, "", { ...DISPLAY_DEFAULTS, hideAmounts: true }, { decimals: 0 }), "140");
assert.equal(formatAmount(999, "₹", DISPLAY_DEFAULTS, { currency: "INR" }), "₹999.00");
assert.equal(formatAmount(123456.7, "$", DISPLAY_DEFAULTS, { currency: "USD" }), "$123,456.70");
assert.equal(formatAmount(123456.7, "₹", { ...DISPLAY_DEFAULTS, numberFormat: "1,000.00" }, { currency: "INR" }), "₹123,456.70");

// Money in each of Cashew's number formats.
const us = { ...DISPLAY_DEFAULTS, numberFormat: "1,000.00" as const };
assert.equal(formatAmount(1234567.5, "$", us), "$1,234,567.50");
assert.equal(formatAmount(-42, "₹", us), "-₹42.00");
assert.equal(formatAmount(1234.5, "€", { ...us, numberFormat: "1.000,00" }), "€1.234,50");
assert.equal(formatAmount(1234.5, "€", { ...us, numberFormat: "1 000,00" }), "€1 234,50");
assert.equal(formatAmount(1234.5, "€", { ...us, numberFormat: "1.000,00 $" }), "1.234,50 €");
assert.equal(formatAmount(999, "", us, { decimals: 0 }), "999");
// Short numbers only where asked for (headline totals), only from 10,000, and only when the setting is on.
assert.equal(formatAmount(65700.23, "$", us, { short: true }), "$65,700.23");
assert.equal(formatAmount(65700.23, "$", { ...us, shortNumbers: true }, { short: true }), "$65.7K");
assert.equal(formatAmount(2_500_000, "$", { ...us, shortNumbers: true, numberFormat: "1.000,00" }, { short: true }), "$2,5M");
assert.equal(formatAmount(9_999, "$", { ...us, shortNumbers: true }, { short: true }), "$9,999.00");
assert.equal(formatAmount(65700, "$", { ...us, shortNumbers: true }), "$65,700.00");

// Percentages with the chosen precision and decimal mark.
assert.equal(formatPercent(0.1234, us), "12%");
assert.equal(formatPercent(0.1234, { ...us, percentDecimals: 1 }), "12.3%");
assert.equal(formatPercent(0.1234, { ...us, percentDecimals: 2, numberFormat: "1.000,00" }), "12,34%");

// Weeks start on the chosen day, or the date format's own.
assert.equal(weekStart(-1, "MM/DD/YYYY"), 0);
assert.equal(weekStart(-1, "DD/MM/YYYY"), 1);
assert.equal(weekStart(6, "MM/DD/YYYY"), 6);
assert.equal(daysIntoWeek(new Date(2026, 9, 25), 1), 6); // Sunday 25 Oct 2026 is the 7th day of a Monday week
assert.equal(daysIntoWeek(new Date(2026, 9, 25), 0), 0);
assert.equal(daysIntoWeek(new Date(2026, 9, 24), 6), 0); // Saturday starts a Saturday week

console.log("display: all checks pass");
