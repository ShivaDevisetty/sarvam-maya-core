// Checks for Cashew-style category icons. Run: npm run check:categories
import assert from "node:assert/strict";
import { cashewIconUrl, isCategoryIcon, isEmoji, parseCategoryIcon, searchCashewIcons, suggestCashewIcon } from "./cashewIcons";

// Parsing: Cashew pictures, emoji, older keys shown as Cashew pictures, and keys with no picture.
assert.deepEqual(parseCategoryIcon("groceries"), { kind: "cashew", name: "groceries" });
assert.deepEqual(parseCategoryIcon("emoji:🍕"), { kind: "emoji", emoji: "🍕" });
assert.deepEqual(parseCategoryIcon("cart"), { kind: "cashew", name: "shopping-cart" });
assert.deepEqual(parseCategoryIcon("more-horizontal"), { kind: "key", key: "more-horizontal" });

// Validation at the API: only known pictures, keys or a real emoji.
assert.ok(isCategoryIcon("groceries"));
assert.ok(isCategoryIcon("atm-machine(1)"));
assert.ok(isCategoryIcon("cart"));
assert.ok(isCategoryIcon("emoji:🇮🇳"));
assert.ok(isCategoryIcon("emoji:👨‍👩‍👧"));
assert.ok(!isCategoryIcon("../secret"));
assert.ok(!isCategoryIcon("groceries.png"));
assert.ok(!isCategoryIcon("emoji:"));
assert.ok(!isCategoryIcon("emoji:abc"));
assert.ok(!isCategoryIcon("emoji:12"));
assert.ok(!isCategoryIcon("emoji:<img>"));
assert.ok(!isEmoji("🍕".repeat(17)));

// URLs are built only from names, encoded.
assert.equal(cashewIconUrl("atm-machine(1)"), "/cashew/assets/assets/categories/atm-machine(1).png");

// Suggestions from the category name.
assert.equal(suggestCashewIcon("Groceries"), "groceries");
assert.equal(suggestCashewIcon("Coffee shops"), "coffee");
assert.equal(suggestCashewIcon("Rent"), "rent");
assert.equal(suggestCashewIcon(""), null);
assert.equal(suggestCashewIcon("zz"), null);

// Search covers names and tags.
assert.ok(searchCashewIcons("pizza").includes("pizza"));
assert.ok(searchCashewIcons("").length >= 270);
assert.equal(searchCashewIcons("qqqqzzzz").length, 0);

console.log("cashewIcons: all checks passed");
