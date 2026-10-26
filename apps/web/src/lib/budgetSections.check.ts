import assert from "node:assert/strict";
import { SUBSCRIPTION_SECTION, SCHEDULED_SECTION, BUDGET_SECTIONS } from "./budgetSections";

// Subscriptions config checks
assert.equal(SUBSCRIPTION_SECTION.key, "subscriptions");
assert.equal(SUBSCRIPTION_SECTION.layout, "cards");
assert.ok(SUBSCRIPTION_SECTION.fields.some((f) => f.key === "name" && f.required));
assert.ok(SUBSCRIPTION_SECTION.fields.some((f) => f.key === "amount" && f.required));
assert.ok(SUBSCRIPTION_SECTION.fields.some((f) => f.key === "nextRenewal" && f.required));

// Summary test
const subSummary = SUBSCRIPTION_SECTION.summary([
  { id: "1", name: "Netflix", amount: 15.99, currency: "USD", billingCycle: "monthly", active: true },
  { id: "2", name: "Gym", amount: 120, currency: "USD", billingCycle: "yearly", active: true },
  { id: "3", name: "Old App", amount: 9.99, currency: "USD", billingCycle: "monthly", active: false },
]);
assert.ok(subSummary.length >= 2);
assert.equal(subSummary[1].value, "2"); // 2 active services

// Scheduled config checks
assert.equal(SCHEDULED_SECTION.key, "scheduled");
assert.equal(SCHEDULED_SECTION.layout, "cards");
assert.ok(SCHEDULED_SECTION.fields.some((f) => f.key === "name" && f.required));
assert.ok(SCHEDULED_SECTION.fields.some((f) => f.key === "amount" && f.required));
assert.ok(SCHEDULED_SECTION.fields.some((f) => f.key === "dueDate" && f.required));

// Scheduled summary test
const billSummary = SCHEDULED_SECTION.summary([
  { id: "1", name: "Rent", amount: 1500, currency: "USD", dueDate: "2026-11-01", recurring: true, paid: false },
  { id: "2", name: "Electric", amount: 80, currency: "USD", dueDate: "2026-10-20", recurring: true, paid: false },
  { id: "3", name: "Internet", amount: 60, currency: "USD", dueDate: "2026-10-15", recurring: true, paid: true },
]);
assert.ok(billSummary.length >= 3);
assert.equal(billSummary[2].value, "3"); // 3 total tracked

assert.ok(BUDGET_SECTIONS.subscriptions);
assert.ok(BUDGET_SECTIONS.scheduled);

console.log("budgetSections: all checks pass");

