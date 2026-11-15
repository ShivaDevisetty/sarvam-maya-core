import assert from "assert";
import { evaluateBatchQuota, evaluateQuota, memberFilesFull, USER_QUOTAS } from "./quotasCore";

// Unit tests for multi-tenant soft quotas
console.log("Checking multi-tenant user soft quotas...");

// A batch must fit whole, or none of it is added.
assert.strictEqual(evaluateBatchQuota(1990, 10, USER_QUOTAS.MAX_EXPENSES, "x").allowed, true);
assert.strictEqual(evaluateBatchQuota(1990, 11, USER_QUOTAS.MAX_EXPENSES, "x").allowed, false);
const refused = evaluateBatchQuota(1990, 11, USER_QUOTAS.MAX_EXPENSES, "expense transactions");
assert.ok(!refused.allowed && refused.error.includes("only 10 more"), "says how many still fit");
assert.strictEqual(evaluateBatchQuota(2500, 1, USER_QUOTAS.MAX_EXPENSES, "x").allowed, false);

// 1. Expense quota
assert.strictEqual(evaluateQuota(0, USER_QUOTAS.MAX_EXPENSES, "expense transactions").allowed, true);
assert.strictEqual(evaluateQuota(1999, USER_QUOTAS.MAX_EXPENSES, "expense transactions").allowed, true);
assert.strictEqual(evaluateQuota(2000, USER_QUOTAS.MAX_EXPENSES, "expense transactions").allowed, false);
assert.strictEqual(evaluateQuota(2005, USER_QUOTAS.MAX_EXPENSES, "expense transactions").allowed, false);

// 2. Health quota
assert.strictEqual(evaluateQuota(499, USER_QUOTAS.MAX_HEALTH_RECORDS, "health logs").allowed, true);
assert.strictEqual(evaluateQuota(500, USER_QUOTAS.MAX_HEALTH_RECORDS, "health logs").allowed, false);

// 3. Vault quota
assert.strictEqual(evaluateQuota(199, USER_QUOTAS.MAX_VAULT_ITEMS, "vault items").allowed, true);
assert.strictEqual(evaluateQuota(200, USER_QUOTAS.MAX_VAULT_ITEMS, "vault items").allowed, false);

// 4. My Journey: 500 milestones per account.
assert.strictEqual(evaluateQuota(499, USER_QUOTAS.MAX_JOURNEY_MILESTONES, "milestones").allowed, true);
assert.strictEqual(evaluateQuota(500, USER_QUOTAS.MAX_JOURNEY_MILESTONES, "milestones").allowed, false);

// 5. Member file ceiling: 500 files, a batch has to fit whole, the admin is exempt.
assert.strictEqual(memberFilesFull("MEMBER", 499, 1), false, "the 500th file fits");
assert.strictEqual(memberFilesFull("MEMBER", 500, 1), true, "the 501st doesn't");
assert.strictEqual(memberFilesFull("MEMBER", 498, 3), true, "a batch that would pass 500 is refused whole");
assert.strictEqual(memberFilesFull("ADMIN", 10_000, 50), false, "the admin has no file limit");

// Budget records (ADR 0019): subscriptions, scheduled bills and loans together.
assert.strictEqual(evaluateQuota(499, USER_QUOTAS.MAX_BUDGET_RECORDS, "x").allowed, true);
assert.strictEqual(evaluateQuota(500, USER_QUOTAS.MAX_BUDGET_RECORDS, "x").allowed, false);
console.log("All multi-tenant soft quota checks passed!");
