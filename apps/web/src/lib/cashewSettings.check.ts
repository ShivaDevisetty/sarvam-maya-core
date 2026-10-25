// Budget follows the app's look: withAppLook keeps Cashew's own settings and overrides only the shared ones.
// Run: npm run check:cashew
import assert from "node:assert/strict";
import { withAppLook } from "./cashewSettings";

const read = (stored: string) => JSON.parse(JSON.parse(stored));

// First open: nothing saved yet.
const fresh = read(withAppLook(null, { palette: "standard", theme: "system", accent: null, language: "en" }));
assert.deepEqual(fresh, {
  accentColor: "0xff1b447a", accentSystemColor: false, materialYou: false, forceFullDarkBackground: false, theme: "system", font: "Metropolis", locale: "en",
  customNumberFormat: false, numberFormatDelimiter: ",", numberFormatDecimal: ".", numberFormatCurrencyFirst: true, shortNumberFormat: null,
  percentagePrecision: 0, firstDayOfWeek: -1, use24HourFormat: "system", increaseTextContrast: false, appAnimations: 0, numberCountUpAnimation: true, forceSmallHeader: false,
});

// The settings that moved into the app reach Budget in Cashew's own terms.
const moved = read(withAppLook(null, { palette: "standard", theme: "system", accent: null, language: "en", timeFormat: "12h",
  display: { numberFormat: "1 000,00 $", shortNumbers: true, percentDecimals: 1, firstDay: 1, contrast: true, animations: "off", countUp: false, compactHeader: true } }));
assert.equal(moved.numberFormatDelimiter, " ");
assert.equal(moved.numberFormatDecimal, ",");
assert.equal(moved.numberFormatCurrencyFirst, false);
assert.equal(moved.shortNumberFormat, "compact");
assert.equal(moved.percentagePrecision, 1);
assert.equal(moved.firstDayOfWeek, 1);
assert.equal(moved.use24HourFormat, "12-hour");
assert.equal(moved.increaseTextContrast, true);
assert.equal(moved.appAnimations, 2);
assert.equal(moved.numberCountUpAnimation, false);
assert.equal(moved.forceSmallHeader, true);

// Cashew's other settings survive; the shared ones follow the app.
const saved = JSON.stringify(JSON.stringify({ currency: "INR", font: "Avenir", theme: "light", hasOnboarded: true }));
const merged = read(withAppLook(saved, { palette: "material-you-black", theme: "dark", accent: "#21F1A8", language: "kn" }));
assert.equal(merged.currency, "INR");
assert.equal(merged.hasOnboarded, true);
assert.equal(merged.font, "Metropolis");
assert.equal(merged.theme, "dark");
assert.equal(merged.accentColor, "0xff21f1a8");
assert.equal(merged.materialYou, true);
assert.equal(merged.forceFullDarkBackground, true);
assert.equal(merged.locale, "System"); // Cashew has no Kannada

// Unreadable saved settings and unknown values fall back safely.
const broken = read(withAppLook("{not json", { palette: "cyprus-sand", theme: "sepia", accent: "red", language: "te" }));
assert.equal(broken.materialYou, false);
assert.equal(broken.theme, "system");
assert.equal(broken.accentColor, "0xff1b447a");
assert.equal(broken.locale, "te");

console.log("cashewSettings: all checks pass");
