// npm run check:brandlogos — the brand lookup behind MerchantAvatar and /api/logos (ADR 0016).
import assert from "node:assert/strict";
import { brandDomain, cleanMerchantName, isKnownBrandDomain, monogram } from "./brandLogos";

// Statement lines lose their payment rail, web suffix and reference numbers.
assert.equal(cleanMerchantName("UPI/SWIGGY/1234567890/Payment"), "SWIGGY Payment");
assert.equal(cleanMerchantName("ACH NETFLIX.COM *4471"), "NETFLIX");
assert.equal(cleanMerchantName("POS 4411 RAMESH TAILORS HYD"), "RAMESH TAILORS HYD");
assert.equal(cleanMerchantName("NEFT-ACME PVT LTD-SALARY NOV"), "ACME PVT LTD-SALARY NOV"); // hyphens inside a name stay (T-Mobile, 7-Eleven)
assert.equal(brandDomain("T-Mobile bill"), "t-mobile.com");
assert.equal(cleanMerchantName("DEBIT ZOMATO ORDER #88213"), "ZOMATO ORDER");
assert.equal(cleanMerchantName("  Netflix  "), "Netflix");
assert.equal(cleanMerchantName(""), "");

// Known brands resolve, whatever the statement wrapped around them.
assert.equal(brandDomain("UPI/SWIGGY/1234567890/Payment"), "swiggy.com");
assert.equal(brandDomain("ACH NETFLIX.COM *4471"), "netflix.com");
assert.equal(brandDomain("Netflix"), "netflix.com");
assert.equal(brandDomain("HDFC Credit Card"), "hdfcbank.com");
assert.equal(brandDomain("Bank of America checking"), "bankofamerica.com");
assert.equal(brandDomain("IMPS/AIRTEL PAYMENTS/998"), "airtel.in");
assert.equal(brandDomain("Jio recharge"), "jio.com");
assert.equal(brandDomain("SBI"), "sbi.co.in");

// Partial words and unknown names don't match: they keep the monogram and never leave the app.
assert.equal(brandDomain("Ramesh Tailors"), null);
assert.equal(brandDomain("Salary · ACME Pvt Ltd"), null);
assert.equal(brandDomain("Wise cafe"), null);
assert.equal(brandDomain("netf"), null);
assert.equal(brandDomain("Sbiscuits"), null); // "sbi" only as a whole word
assert.equal(brandDomain("x"), null);
assert.equal(brandDomain(""), null);

// The route fetches only listed domains.
assert.equal(isKnownBrandDomain("netflix.com"), true);
assert.equal(isKnownBrandDomain("evil.example.com"), false);
assert.equal(isKnownBrandDomain("netflix.com/../x"), false);

// Monograms: the first letter or digit, upper case, and the same tint every time for the same name.
assert.deepEqual(monogram("Ramesh Tailors").initial, "R");
assert.equal(monogram("POS 4411 ramesh tailors").initial, "R");
assert.equal(monogram("7-Eleven").initial, "7");
assert.equal(monogram("").initial, "?");
assert.equal(monogram("Ramesh Tailors").tint, monogram("Ramesh Tailors").tint);
assert.ok(monogram("Anything at all").tint >= 0 && monogram("Anything at all").tint < 5);

console.log("brand logos: all checks pass");
