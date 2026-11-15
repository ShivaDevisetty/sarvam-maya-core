import assert from "node:assert/strict";
import { SUBSCRIPTION_SECTION, SCHEDULED_SECTION, BUDGET_SECTIONS } from "./budgetSections";
import { askedBudgetTab, budgetHrefFor } from "./budgetTabs";
import { budgetStatus, currentWindow, goalSaved, isDateKey, recentWindows, spentIn } from "./budgetPeriods";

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


// Budget's tabs, and Spending's old links (ADR 0019)
assert.deepEqual(askedBudgetTab("loans"), { tab: "loans" });
assert.deepEqual(askedBudgetTab("overview"), { tab: "home" });
assert.deepEqual(askedBudgetTab("reports"), { tab: "all-spending" });
assert.deepEqual(askedBudgetTab("categories"), { tab: "transactions", view: "categories" });
assert.deepEqual(askedBudgetTab("goals"), { tab: "goals" });
assert.equal(askedBudgetTab("../settings"), null);
assert.equal(askedBudgetTab(null), null);
assert.equal(budgetHrefFor(new URLSearchParams("")), "/budget");
assert.equal(budgetHrefFor(new URLSearchParams("action=new")), "/budget?action=new");
assert.equal(budgetHrefFor(new URLSearchParams("month=2026-03&tab=transactions&open=abc")), "/budget?month=2026-03&open=abc&tab=transactions");
assert.equal(budgetHrefFor(new URLSearchParams("tab=export")), "/budget?tab=transactions&view=export");
assert.equal(budgetHrefFor(new URLSearchParams("tab=nope&x=1")), "/budget?x=1");
console.log("budget tabs: all checks pass");

// Budget periods and goal progress (ADR 0019 release 2)
assert.deepEqual(currentWindow("MONTHLY", "2026-02-14", 1), { start: "2026-02-01", end: "2026-02-28" });
assert.deepEqual(currentWindow("MONTHLY", "2028-02-29", 1), { start: "2028-02-01", end: "2028-02-29" }, "a leap year");
assert.deepEqual(currentWindow("WEEKLY", "2026-11-15", 1), { start: "2026-11-09", end: "2026-11-15" }, "a Sunday, weeks from Monday");
assert.deepEqual(currentWindow("WEEKLY", "2026-11-15", 0), { start: "2026-11-15", end: "2026-11-21" }, "weeks from Sunday");
assert.deepEqual(currentWindow("WEEKLY", "2026-11-13", 6), { start: "2026-11-07", end: "2026-11-13" }, "weeks from Saturday");
assert.deepEqual(currentWindow("CUSTOM", "2026-11-15", 1, { start: "2026-12-20", end: "2027-01-05" }), { start: "2026-12-20", end: "2027-01-05" });
assert.deepEqual(recentWindows("MONTHLY", currentWindow("MONTHLY", "2026-03-10", 1), 3), [
  { start: "2026-01-01", end: "2026-01-31" }, { start: "2026-02-01", end: "2026-02-28" }, { start: "2026-03-01", end: "2026-03-31" },
]);
assert.deepEqual(recentWindows("WEEKLY", { start: "2026-11-09", end: "2026-11-15" }, 2), [{ start: "2026-11-02", end: "2026-11-08" }, { start: "2026-11-09", end: "2026-11-15" }]);
assert.equal(recentWindows("CUSTOM", { start: "2026-12-20", end: "2027-01-05" }, 6).length, 1);
const spend = [
  { date: "2026-11-09", amount: 10, categoryId: "food" }, { date: "2026-11-15", amount: 5, categoryId: "fun" },
  { date: "2026-11-16", amount: 99, categoryId: "food" }, { date: "2026-11-10", amount: 7, categoryId: null },
];
assert.equal(spentIn(spend, ["food", "fun"], { start: "2026-11-09", end: "2026-11-15" }), 15, "both ends included, two categories");
assert.equal(spentIn(spend, [], { start: "2026-11-09", end: "2026-11-15" }), 22, "no categories: all spending");
assert.equal(budgetStatus(86, 100), "close");
assert.equal(budgetStatus(101, 100), "over");
assert.equal(budgetStatus(5, 0), "ok");
assert.equal(goalSaved({ startAmount: 100, accountBalance: 2500, categoryTotal: 40 }), 2500, "the account wins");
assert.equal(goalSaved({ startAmount: 100, accountBalance: null, categoryTotal: 40 }), 140);
assert.equal(goalSaved({ startAmount: 100, accountBalance: null, categoryTotal: null }), 100);
assert.ok(isDateKey("2026-02-28") && !isDateKey("2026-02-30") && !isDateKey("2026-2-1") && !isDateKey(null));
console.log("budget periods and goals: all checks pass");
