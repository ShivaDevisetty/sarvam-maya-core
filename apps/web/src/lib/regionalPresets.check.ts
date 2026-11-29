// npm run check:presets: the regional presets (lib/regionalPresets.ts) and the Flutter app's copy of them.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { CURRENCIES, CURRENCY_SYMBOL } from "./expensesTypes";
import { appsFor, REGIONS, regionFor } from "./regionalPresets";

assert.deepEqual(["INR", "USD", "GBP", "AUD", "CAD", "MXN", "EUR", null].map((c) => regionFor(c).code), ["IN", "US", "GB", "AU", "CA", "MX", "OTHER", "OTHER"]);
assert.ok(appsFor("INR", "UPI").includes("Google Pay"));
assert.deepEqual(appsFor("CAD", "UPI"), [], "UPI apps are India's only");
assert.deepEqual(appsFor("INR", null), []);
assert.ok(regionFor("CAD").methods.includes("Interac e-Transfer") && regionFor("CAD").methods.includes("Interac Debit"), "e-Transfer and debit stay apart");
assert.ok(regionFor("MXN").methods.includes("SPEI"));

for (const region of REGIONS) {
  assert.ok(region.methods.length > 0 && new Set(region.methods).size === region.methods.length, `${region.code}: methods present and unique`);
  assert.ok(region.methods.every((m) => m.length <= 40) && region.bills.every((b) => b.length <= 80), `${region.code}: labels fit their columns`);
  for (const method of Object.keys(region.apps)) assert.ok(region.methods.includes(method), `${region.code}: apps for a listed method`);
  if (region.currency) assert.ok((CURRENCIES as readonly string[]).includes(region.currency), `${region.code}: ${region.currency} can be recorded`);
}
// Every currency a transaction can use has its own region (no presets left to the generic set by accident).
for (const currency of CURRENCIES) assert.notEqual(regionFor(currency).code, "OTHER", currency);

// Every currency shows its own symbol: four of them are called dollars or pesos and share "$".
assert.equal(new Set(CURRENCIES.map((c) => CURRENCY_SYMBOL[c])).size, CURRENCIES.length);

// The Flutter app reads its own copy: byte for byte the same file.
const web = readFileSync(join(__dirname, "../data/regionalPresets.json"), "utf8");
const mobile = readFileSync(join(__dirname, "../../../mobile/assets/regional_presets.json"), "utf8");
assert.equal(mobile, web, "apps/mobile/assets/regional_presets.json differs: copy apps/web/src/data/regionalPresets.json over it");
console.log("presets: all checks pass");
