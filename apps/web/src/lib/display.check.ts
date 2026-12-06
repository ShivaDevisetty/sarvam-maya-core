// The app-wide display settings: cleaning stored values, and money and percentage formatting. Run: npm run check:display
import assert from "node:assert/strict";
import { billAlertText, DISPLAY_DEFAULTS, daysIntoWeek, formatAmount, formatPercent, toDisplayPrefs, weekStart } from "./display";
import { demoFactor } from "./demoLive";

// Stored values are cleaned: unknown fields dropped, bad values fall back, good ones kept.
assert.deepEqual(toDisplayPrefs(null), DISPLAY_DEFAULTS);
assert.deepEqual(toDisplayPrefs({ numberFormat: "1.000,00", contrast: true, animations: "off", firstDay: 1, percentDecimals: 2, evil: "<script>" }),
  { ...DISPLAY_DEFAULTS, numberFormat: "1.000,00", contrast: true, animations: "off", firstDay: 1, percentDecimals: 2 });
assert.deepEqual(toDisplayPrefs({ numberFormat: "1;000", animations: "wild", firstDay: 3, percentDecimals: 5, countUp: "yes" }), DISPLAY_DEFAULTS);
assert.equal(DISPLAY_DEFAULTS.numberFormat, "auto");
assert.equal(DISPLAY_DEFAULTS.direction, "ltr", "left to right unless chosen");
assert.equal(toDisplayPrefs({ direction: "rtl" }).direction, "rtl");
assert.equal(toDisplayPrefs({ direction: "up" }).direction, "ltr", "an unknown direction falls back");
// A patch keeps what it doesn't mention (the fallback).
assert.equal(toDisplayPrefs({ countUp: false }, { ...DISPLAY_DEFAULTS, contrast: true }).contrast, true);

// "Follow the currency" (the default) keeps Indian lakh grouping for rupees, as the app always did.
assert.equal(formatAmount(10000000, "₹", DISPLAY_DEFAULTS, { currency: "INR" }), "₹1,00,00,000.00");
assert.equal(formatAmount(123456.7, "₹", DISPLAY_DEFAULTS, { currency: "INR" }), "₹1,23,456.70");
// The eye button: money is masked; a plain number (grams, counts) isn't.
assert.equal(formatAmount(123456.7, "₹", { ...DISPLAY_DEFAULTS, hideAmounts: true }, { currency: "INR" }), "₹••••");
assert.equal(formatAmount(140, "", { ...DISPLAY_DEFAULTS, hideAmounts: true }, { decimals: 0 }), "140");
// Hidden amounts keep the format's symbol position, and hide the sign too.
assert.equal(formatAmount(-99.5, "€", { ...DISPLAY_DEFAULTS, numberFormat: "1.000,00 $", hideAmounts: true }, { currency: "EUR" }), "•••• €");
assert.equal(formatAmount(99.5, "", { ...DISPLAY_DEFAULTS, hideAmounts: true }, { currency: "EUR" }), "••••");
assert.equal(formatAmount(999, "₹", DISPLAY_DEFAULTS, { currency: "INR" }), "₹999.00");
assert.equal(formatAmount(123456.7, "$", DISPLAY_DEFAULTS, { currency: "USD" }), "$123,456.70");
assert.equal(formatAmount(123456.7, "₹", { ...DISPLAY_DEFAULTS, numberFormat: "1,000.00" }, { currency: "INR" }), "₹123,456.70");

// Money in each of Sarvix's number formats.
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

// Bill alerts: name and due date in the account's format, never an amount (lock screens show them).
const due = new Date("2026-11-09T00:00:00.000Z");
const now = new Date("2026-11-08T04:00:00.000Z");
assert.deepEqual(billAlertText("Netflix", due, now, "DD/MM/YYYY"), { title: "Sarvix Alert: Netflix", body: "Due tomorrow, 09/11/2026. Open Sarvix to see the amount." });
assert.equal(billAlertText("Netflix", due, now, "MM/DD/YYYY").body, "Due tomorrow, 11/09/2026. Open Sarvix to see the amount.");
assert.equal(billAlertText("Netflix", due, now, "YYYY-MM-DD").body, "Due tomorrow, 2026-11-09. Open Sarvix to see the amount.");
assert.equal(billAlertText("Rent", now, now, "nonsense").body, "Due today, 08/11/2026. Open Sarvix to see the amount.");
assert.match(billAlertText("Gym", new Date("2026-11-11T00:00:00.000Z"), now, "DD/MM/YYYY").body, /^Due in 3 days, 11\/11\/2026\./);
assert.doesNotMatch(JSON.stringify(billAlertText("Gym 499", due, now, "DD/MM/YYYY")), /\d+\.\d{2}|₹|\$|INR|USD/);

// Demo mode's drift (lib/demoLive.ts): the real value at tick 0, the same factor for the same id and tick, within the
// spread, different values drifting apart, none when the spread is 0.
assert.equal(demoFactor("spent", 0), 1);
assert.equal(demoFactor("spent", -3), 1);
assert.equal(demoFactor("spent", 4, 0), 1);
assert.equal(demoFactor("spent", 7), demoFactor("spent", 7));
for (let t = 1; t < 200; t++) { const f = demoFactor(`v${t % 9}`, t, 0.05); assert.ok(f >= 0.95 && f <= 1.05, `factor ${f} at tick ${t}`); }
assert.notEqual(demoFactor("spent", 5), demoFactor("income", 5));

// Icons (ADR 0030): Bold duotone and Colorful until chosen; only Solar's six styles and the three colour modes stay.
assert.equal(DISPLAY_DEFAULTS.iconStyle, "bold-duotone");
assert.equal(DISPLAY_DEFAULTS.iconColor, "colorful");
assert.equal(toDisplayPrefs({ iconStyle: "line-duotone", iconColor: "adaptive" }).iconStyle, "line-duotone");
assert.equal(toDisplayPrefs({ iconStyle: "neon", iconColor: "rainbow" }).iconStyle, "bold-duotone", "an unknown style falls back");
assert.equal(toDisplayPrefs({ iconColor: "rainbow" }).iconColor, "colorful", "an unknown colour falls back");
const keep = toDisplayPrefs({ iconStyle: "outline", iconColor: "monochrome", animations: "off" });
assert.deepEqual([toDisplayPrefs({ iconStyle: "bold" }, keep).iconColor, toDisplayPrefs({ iconStyle: "bold" }, keep).animations], ["monochrome", "off"], "a partial change keeps the rest");

console.log("display: all checks pass");
