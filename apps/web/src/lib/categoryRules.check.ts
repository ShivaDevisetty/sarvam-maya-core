import assert from "node:assert/strict";
import { DEFAULT_CATEGORY_RULES, learnMerchantCategories, matchCategoryRule, merchantKey } from "./categoryRules";

const mockCategories = [
  { id: "cat-1", name: "Transport" },
  { id: "cat-2", name: "Groceries" },
  { id: "cat-3", name: "Dining" },
  { id: "cat-4", name: "Software & Cloud" },
  { id: "cat-5", name: "Entertainment" },
];

// Test 1: Uber -> Transport
const r1 = matchCategoryRule("UBER *TRIP 1234 SAN FRANCISCO", mockCategories, DEFAULT_CATEGORY_RULES);
assert(r1 !== null, "Uber should match a rule");
assert.equal(r1.categoryId, "cat-1");
assert.equal(r1.categoryName, "Transport");

// Test 2: Whole Foods -> Groceries
const r2 = matchCategoryRule("Whole Foods Market", mockCategories, DEFAULT_CATEGORY_RULES);
assert(r2 !== null, "Whole Foods should match Groceries");
assert.equal(r2.categoryId, "cat-2");

// Test 3: Vercel -> Software
const r3 = matchCategoryRule("VERCEL PRO SUBSCRIPTION", mockCategories, DEFAULT_CATEGORY_RULES);
assert(r3 !== null, "Vercel should match Software");
assert.equal(r3.categoryId, "cat-4");

// Test 4: Custom rule precedence
const customRules = [
  { id: "c-1", pattern: "custom-mart", targetCategory: "Groceries" },
  ...DEFAULT_CATEGORY_RULES,
];
const r4 = matchCategoryRule("Payment to custom-mart", mockCategories, customRules);
assert(r4 !== null, "Custom rule should match");
assert.equal(r4.categoryId, "cat-2");

// Test 5: Unknown merchant returns null
const r5 = matchCategoryRule("XYZ Random Unknown Entity 999", mockCategories, DEFAULT_CATEGORY_RULES);
assert.equal(r5, null, "Unknown merchant should return null");

// Test 6: A rule finds a category under another name
assert.equal(matchCategoryRule("ZOMATO ORDER", [{ id: "f", name: "Food & Drinks" }], DEFAULT_CATEGORY_RULES)?.categoryId, "f", "Zomato goes to Food");
assert.equal(matchCategoryRule("UBER TRIP", [{ id: "t", name: "Transit" }], DEFAULT_CATEGORY_RULES)?.categoryId, "t", "Uber goes to Transit");

// Test 7: One merchant, however the bank writes it
assert.equal(merchantKey("UPI/ZOMATO/88213"), merchantKey("upi zomato 4471"));
assert.equal(merchantKey("12345 / 678"), "", "no words, no merchant");

// Test 8: The most used category wins
const learned = learnMerchantCategories([
  { text: "Corner Cafe 12", categoryId: "gifts" },
  { text: "CORNER CAFE 99", categoryId: "dining" },
  { text: "corner cafe", categoryId: "dining" },
  { text: "1234", categoryId: "skipped" },
]);
assert.equal(learned.get(merchantKey("CORNER CAFE LONDON")), "dining");
assert.equal(learned.size, 1);

console.log("All categoryRules tests passed!");
