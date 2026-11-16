import assert from "node:assert/strict";
import { isMoneyIn, linkFits, liveSectionOf, movable, uniqueCategoryName } from "./wealthCore";
import { accountPatchSchema, accountSchema, categoryPatchSchema } from "./expensesTypes";

// Live sections: liquid accounts and cards only; investments and loans never count as cash.
assert.equal(liveSectionOf("DEBIT"), "accounts");
assert.equal(liveSectionOf("SAVINGS"), "accounts");
assert.equal(liveSectionOf("CASH"), "accounts");
assert.equal(liveSectionOf("CREDIT"), "cards");
assert.equal(liveSectionOf("LOAN"), null);
assert.equal(liveSectionOf("INVESTMENT"), null);

// Links: same section and currency.
assert.equal(linkFits("accounts:a1", "DEBIT", "USD", "USD"), true);
assert.equal(linkFits("cards:c1", "CREDIT", "INR", "INR"), true);
assert.equal(linkFits("accounts:a1", "CREDIT", "USD", "USD"), false); // a card can't replace a bank account
assert.equal(linkFits("cards:c1", "DEBIT", "USD", "USD"), false);
assert.equal(linkFits("accounts:a1", "DEBIT", "USD", "INR"), false); // other currency
assert.equal(linkFits("accounts:a1", "LOAN", "USD", "USD"), false); // loans don't count live
assert.equal(linkFits("accounts:gone", "DEBIT", "USD", null), false); // not this owner's, or deleted

// The old types.
for (const t of ["income", "deposit", "refund"]) assert.equal(isMoneyIn(t), true);
for (const t of ["expense", "withdrawal", "transfer"]) assert.equal(isMoneyIn(t), false);
assert.equal(movable("USD"), true);
assert.equal(movable("EUR"), false);

// New category names never collide (expense_categories is unique per account and name).
assert.equal(uniqueCategoryName("Salary", true, ["Food"]), "Salary");
assert.equal(uniqueCategoryName("Salary", false, ["Salary"]), "Salary (out)");
assert.equal(uniqueCategoryName("rent", true, ["Rent", "Rent (in)"]), "rent (in 2)");
assert.equal(uniqueCategoryName("  ", false, []), "Uncategorized");
const long = "A".repeat(60);
const named = uniqueCategoryName(long, true, [long]);
assert.equal(named.length, 60);
assert.ok(named.endsWith(" (in)"));
assert.notEqual(uniqueCategoryName(long, true, [long, named]), named);

// A partial PATCH carries only what was sent: zod 4 would otherwise fill kind DEBIT, opening balance 0 and isIncome false.
assert.deepEqual(accountPatchSchema.parse({ includeInWealth: true }), { includeInWealth: true });
assert.deepEqual(accountPatchSchema.parse({ archived: true }), { archived: true });
assert.equal(accountPatchSchema.parse({ kind: "CREDIT" }).kind, "CREDIT");
assert.deepEqual(categoryPatchSchema.parse({ name: "Salary" }), { name: "Salary" });
assert.equal(accountSchema.parse({ name: "Wallet", currency: "USD" }).kind, "DEBIT"); // a new account still gets its defaults

console.log("wealth: all checks pass");
