// Currency conversion and fallback assertions: run with npm run check:currency
import assert from "node:assert/strict";
import { ALL_CURRENCIES, CURRENCY_DICT, formatCurrency, getCurrency, getCurrencySymbol, POPULAR_CURRENCIES } from "./currencies";
import { convertCurrency } from "./fx";
import { inViewCurrency, setViewCurrency } from "./displayState";

// Display conversion for the header picker: both held currencies convert, and a missing rate leaves the amount alone.
const pickerRates = { USD: 1, INR: 90, EUR: 0.9 };
setViewCurrency("EUR", pickerRates);
assert.deepEqual(inViewCurrency(100, "USD"), { amount: 90, currency: "EUR" });
assert.deepEqual(inViewCurrency(900, "INR"), { amount: 9, currency: "EUR" });
assert.deepEqual(inViewCurrency(5, "EUR"), { amount: 5, currency: "EUR" });
assert.deepEqual(inViewCurrency(5, "XYZ"), { amount: 5, currency: "XYZ" });
setViewCurrency("ZZZ", pickerRates);
assert.deepEqual(inViewCurrency(100, "USD"), { amount: 100, currency: "USD" });
setViewCurrency(null);
assert.deepEqual(inViewCurrency(100, "USD"), { amount: 100, currency: "USD" });

// 1. Currency registry checks
assert.ok(ALL_CURRENCIES.length >= 150, "Expected at least 150 global currencies");
assert.ok(POPULAR_CURRENCIES.includes("USD"));
assert.ok(POPULAR_CURRENCIES.includes("INR"));
assert.ok(POPULAR_CURRENCIES.includes("EUR"));
assert.ok(POPULAR_CURRENCIES.includes("GBP"));

const usd = getCurrency("USD");
assert.equal(usd?.symbol, "$");
assert.equal(usd?.flag, "🇺🇸");

const inr = getCurrency("INR");
assert.equal(inr?.symbol, "₹");
assert.equal(inr?.flag, "🇮🇳");

const eur = getCurrency("EUR");
assert.equal(eur?.symbol, "€");
assert.equal(eur?.flag, "🇪🇺");

assert.equal(getCurrencySymbol("JPY"), "¥");
assert.equal(getCurrencySymbol("UNKNOWN"), "UNKNOWN");

assert.ok(CURRENCY_DICT["USD"] !== undefined);
assert.equal(CURRENCY_DICT["EUR"].symbol, "€");
assert.equal(CURRENCY_DICT["GBP"].symbol, "£");

// formatCurrency helper checks
assert.equal(formatCurrency(1250.5, "USD"), "$1,250.50");
assert.equal(formatCurrency(50000, "INR"), "₹50,000.00");
assert.equal(formatCurrency(1500, "EUR"), "€1,500.00");
assert.equal(formatCurrency(100000, "USD", { short: true }), "$100K");

// 2. Conversion and Fallback Order Checks
// Fallback order:
// 1. Fixed rate mode -> typed rate always wins
// 2. Automatic mode -> API fetched rate wins
// 3. Automatic mode when API rate missing -> falls back to typed rate if configured
// 4. Same currency -> exact identity (amount returned without floating error)

const sampleRates: Record<string, number> = {
  USD: 1,
  EUR: 0.92,
  INR: 84.0,
  GBP: 0.77,
};

// Case 1: Same currency identity
assert.equal(convertCurrency(100, "USD", "USD", sampleRates), 100);
assert.equal(convertCurrency(500, "INR", "INR", sampleRates), 500);

// Case 2: Standard cross-currency conversion via base
// 100 EUR to INR: (100 / 0.92) * 84 = 9130.4347...
const converted = convertCurrency(100, "EUR", "INR", sampleRates);
assert.ok(converted !== null);
assert.ok(Math.abs(converted - (100 / 0.92) * 84) < 1e-6);

// Case 3: Fixed mode override takes precedence over API rate
const overridesFixed: Record<string, { mode: "auto" | "fixed"; rate?: number }> = {
  INR: { mode: "fixed", rate: 80.0 }, // fixed rate of 80 instead of API's 84
};
const fixedConverted = convertCurrency(100, "USD", "INR", sampleRates, overridesFixed);
assert.equal(fixedConverted, 8000.0);

// Case 4: Automatic mode with rate present uses API rate
const overridesAuto: Record<string, { mode: "auto" | "fixed"; rate?: number }> = {
  INR: { mode: "auto", rate: 80.0 }, // auto mode ignores typed rate when API rate exists
};
const autoConverted = convertCurrency(100, "USD", "INR", sampleRates, overridesAuto);
assert.equal(autoConverted, 8400.0);

// Case 5: Automatic mode when currency not in API rates falls back to typed rate
const overridesFallback: Record<string, { mode: "auto" | "fixed"; rate?: number }> = {
  XYZ: { mode: "auto", rate: 2.5 },
};
const fallbackConverted = convertCurrency(100, "USD", "XYZ", sampleRates, overridesFallback);
assert.equal(fallbackConverted, 250.0);

// Case 6: Missing rate returns null
assert.equal(convertCurrency(100, "USD", "NONEXISTENT", sampleRates), null);

console.log("currency: all checks pass (registry, conversion, fallback order)");
