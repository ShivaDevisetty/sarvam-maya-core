// Checks for Sarvix-style category icons. Run: npm run check:categories
import assert from "node:assert/strict";
import { categoryIconUrl, isCategoryIcon, isEmoji, parseCategoryIcon, searchCategoryIcons, suggestCategoryIcon } from "./categoryIcons";

// Parsing: category pictures, emoji, older keys shown as category pictures, and keys with no picture.
assert.deepEqual(parseCategoryIcon("groceries"), { kind: "picture", name: "groceries" });
assert.deepEqual(parseCategoryIcon("emoji:🍕"), { kind: "emoji", emoji: "🍕" });
assert.deepEqual(parseCategoryIcon("cart"), { kind: "picture", name: "shopping-cart" });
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
assert.equal(categoryIconUrl("atm-machine(1)"), "/category-icons/atm-machine(1).png");

// Suggestions from the category name.
assert.equal(suggestCategoryIcon("Groceries"), "groceries");
assert.equal(suggestCategoryIcon("Coffee shops"), "coffee");
assert.equal(suggestCategoryIcon("Rent"), "rent");
assert.equal(suggestCategoryIcon(""), null);
assert.equal(suggestCategoryIcon("zz"), null);

// Search covers names and tags.
assert.ok(searchCategoryIcons("pizza").includes("pizza"));
assert.ok(searchCategoryIcons("").length >= 270);
assert.equal(searchCategoryIcons("qqqqzzzz").length, 0);

console.log("categoryIcons: all checks passed");
