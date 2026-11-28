import assert from "node:assert/strict";
import { SUBSCRIPTION_SECTION, SCHEDULED_SECTION, BUDGET_SECTIONS } from "./budgetSections";
import { askedBudgetTab, budgetHrefFor } from "./budgetTabs";
import { budgetPace, budgetStatus, currentWindow, goalSaved, isDateKey, recentWindows, spentIn } from "./budgetPeriods";
import { SAMPLE_ACCOUNTS, SAMPLE_CATEGORIES, sampleCounts, sampleRecords, sampleTransactions } from "./budgetSampleCore";
import { amountOf, countsToward, evalExpr, exprFrom, kindFor, missing, pressKey, typesFor, type AddDraft } from "./quickAddCore";
import { addMonths, emi, loanBalance, monthsLeft, schedule, scheduledStatus, storyMonths, type Terms } from "./interestSchedule";

// Subscriptions config checks
assert.equal(SUBSCRIPTION_SECTION.key, "subscriptions");
assert.equal(SUBSCRIPTION_SECTION.layout, "cards");
assert.ok(SUBSCRIPTION_SECTION.fields.some((f) => f.key === "name" && f.required));
assert.ok(SUBSCRIPTION_SECTION.fields.some((f) => f.key === "amount" && f.required));
assert.ok(SUBSCRIPTION_SECTION.fields.some((f) => f.key === "nextRenewal" && f.required));
// Finance #16: cancel-by date and link are there, optional, and show while active.
assert.ok(SUBSCRIPTION_SECTION.fields.some((f) => f.key === "cancelBy" && f.kind === "date" && !f.required));
assert.ok(SUBSCRIPTION_SECTION.fields.some((f) => f.key === "cancelUrl" && !f.required));
assert.ok((SUBSCRIPTION_SECTION.derived?.({ active: "true", cancelBy: new Date(Date.now() + 3 * 864e5).toISOString().slice(0, 10) } as never) ?? []).some((d) => d.label === "Cancel by"));
assert.ok(!(SUBSCRIPTION_SECTION.derived?.({ active: "false", cancelBy: "2030-01-01" } as never) ?? []).some((d) => d.label === "Cancel by"), "a paused one has nothing to cancel");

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

// Sample data (ADR 0019 release 3): fixed, within the 3 months before today, every name marked as a sample
const sample = sampleTransactions("2026-11-15");
assert.ok(sample.length > 40 && sample.length < 120, `${sample.length} sample transactions`);
assert.ok(sample.every((t) => t.date <= "2026-11-15" && t.date >= "2026-08-15"), "within the last 92 days, none ahead");
assert.ok(sample.every((t) => Math.abs(Math.round(t.amount * 100) - t.amount * 100) < 1e-6 && t.amount > 0), "positive, 2 decimals");
assert.ok(sample.every((t) => (t.type === "TRANSFER") === (t.toAccount !== null) && (t.type === "TRANSFER" || t.category !== null)));
assert.ok(sample.every((t) => t.category === null || (t.type === "INCOME") === SAMPLE_CATEGORIES[t.category].isIncome), "income in income categories");
assert.deepEqual(sampleTransactions("2026-11-15"), sample, "the same every time");
assert.equal(sample[sample.length - 1].date, "2026-11-15");
assert.ok([...Object.values(SAMPLE_ACCOUNTS), ...Object.values(SAMPLE_CATEGORIES).map((c) => c.name)].every((name) => name.startsWith("Sample")));
const records = sampleRecords("2026-11-15");
assert.ok([...records.budgets, ...records.goals, ...records.subscriptions, ...records.bills].every((r) => r.name.startsWith("Sample")));
assert.deepEqual(sampleCounts("2026-11-15"), { transactions: sample.length, budgetRecords: 11 });
console.log("budget sample data: all checks pass");

// A budget's pace: what's left, today's mark and the daily allowance (ADR 0019 redesign)
const pace = budgetPace(600, { start: "2026-11-01", end: "2026-11-30", spent: 412.4 }, "2026-11-15");
assert.equal(pace.daysLeft, 16, "15 Nov to 30 Nov, today included");
assert.equal(pace.perDay, 11.72, "187.60 / 16, rounded down to the cent");
assert.ok(Math.abs((pace.today ?? 0) - 14.5 / 30) < 1e-9, "the middle of the 15th day of 30");
assert.equal(budgetPace(100, { start: "2026-11-01", end: "2026-11-30", spent: 130 }, "2026-11-15").perDay, 0, "over: nothing per day");
assert.equal(budgetPace(100, { start: "2026-12-20", end: "2027-01-05", spent: 0 }, "2026-11-15").today, null, "before the period: no mark");
assert.equal(budgetPace(0, { start: "2026-11-01", end: "2026-11-30", spent: 5 }, "2026-11-15").pct, 0);
console.log("budget pace: all checks pass");


// The add flow's number pad and Save rules (quickAddCore)
const typed = (keys: string[]) => keys.reduce(pressKey, "");
assert.equal(typed(["1", "2", "+", "3", ".", "5", "×", "2"]), "12+3.5×2");
assert.equal(amountOf("12+3.5×2"), 19, "× before +");
assert.equal(amountOf("10−4÷2"), 8, "÷ before −");
assert.equal(amountOf("12+"), 12, "a trailing operator is ignored");
assert.deepEqual(evalExpr("5÷0"), { error: "Can't divide by 0." });
assert.equal(typed(["0", "0", ".", ".", "5", "5", "5"]), "0.55", "one point, two decimals, no leading zeros");
assert.equal(typed(["+", "1", "+", "−"]), "1−", "no leading operator; a second one replaces the first");
assert.equal(typed([".", "5"]), "0.5");
assert.equal(pressKey("12", "back"), "1");
assert.equal(pressKey("12", "x"), "12", "unknown keys change nothing");
assert.equal(pressKey("9".repeat(24), "9"), "9".repeat(24), "capped at 24 characters");
assert.equal(exprFrom("91.6"), "91.6");
assert.equal(exprFrom("abc"), "");
assert.deepEqual(typesFor("TRANSFER").map((t) => t.id), ["default", "repetitive"]);
assert.equal(typesFor("EXPENSE").length, 6);
assert.equal(kindFor("borrowed", "EXPENSE"), "INCOME");
assert.equal(kindFor("lent", "INCOME"), "EXPENSE");
assert.equal(kindFor("repetitive", "INCOME"), "INCOME");
const draft = (d: Partial<AddDraft>): AddDraft => ({ kind: "EXPENSE", type: "default", amount: 12.5, title: "", categoryId: "c1", person: "", accountId: "a1", accountCurrency: "USD", toAccountId: "", goal: null, ...d });
assert.deepEqual(missing(draft({})), []);
assert.deepEqual(missing(draft({ categoryId: "", amount: 0 })), ["an amount above 0", "a category"]);
assert.deepEqual(missing(draft({ kind: "TRANSFER", categoryId: "", toAccountId: "a1" })), ["a different account to move it to"]);
assert.deepEqual(missing(draft({ type: "lent", accountId: "" })), ["who it's with"], "money owed needs a person, not an account");
assert.deepEqual(missing(draft({ type: "upcoming", categoryId: "" })), ["a title or a category"]);
assert.deepEqual(missing(draft({ type: "subscription", categoryId: "", title: "Netflix" })), []);
assert.deepEqual(missing(draft({ categoryId: "", goal: { accountId: null, categoryId: null, currency: "USD" }, accountId: "" })), [], "a goal without links only needs an amount");
assert.deepEqual(missing(draft({ goal: { accountId: "a1", categoryId: null, currency: "USD" } })), ["an account in USD to move it from"], "not the goal's own account");
assert.deepEqual(missing(draft({ accountCurrency: "INR", accountId: "a2", goal: { accountId: "a1", categoryId: null, currency: "USD" } })), ["an account in USD to move it from"]);
const budgets = [{ name: "Food", categoryIds: ["c1"], currency: "USD" }, { name: "All", categoryIds: [], currency: "USD" }, { name: "Rupees", categoryIds: [], currency: "INR" }];
assert.deepEqual(countsToward(budgets, "c1", "USD"), ["Food", "All"]);
assert.deepEqual(countsToward(budgets, "c2", "USD"), ["All"]);
assert.deepEqual(countsToward(budgets, "", "USD"), []);
console.log("budget add flow: all checks pass");

// Interest on Owed & lent and long-term loans (interestSchedule, ADR 0020), on the preview's worked examples
const T = "2026-11-15", rupees = (n: number) => `₹${n}`;
const after = (start: string, k: number, days: number) => new Date(Date.parse(`${addMonths(start, k)}T00:00:00Z`) + days * 86400000).toISOString().slice(0, 10);
assert.equal(addMonths("2026-01-31", 1), "2026-02-28", "31 Jan + 1 month");
const raju: Terms = { style: "IN_MONTHLY", rate: 2, rollover: "SIMPLE", start: "2026-06-15", monthly: null };
const rajuPaid = [{ amount: 2000, paidOn: after(raju.start, 0, 20) }, { amount: 1000, paidOn: after(raju.start, 1, 25) }, { amount: 5000, paidOn: after(raju.start, 3, 10) }];
const rs = schedule(100000, rajuPaid, raju, T);
assert.deepEqual([rs.owed, rs.principal, rs.interestOwed, rs.behind, rs.nextDue], [104000, 100000, 4000, 2000, 6000], "2% vaddi: a short month and a missed one carry over");
assert.deepEqual(rs.months.map((m) => m.state), ["paid", "partial", "unpaid", "paid", "unpaid", "due", "next"]);
assert.equal(scheduledStatus(rs, raju, T, rupees).text, "₹2000 behind");
const rc = schedule(100000, rajuPaid, { ...raju, rollover: "COMPOUND" }, T);
assert.deepEqual([rc.owed, rc.nextDue, rc.months[2].open], [104123.65, 2082.47, 101000], "compound: unpaid interest joins the principal");
const caughtUp = schedule(100000, [...rajuPaid, { amount: 4000, paidOn: T }], raju, T);
assert.deepEqual([caughtUp.behind, scheduledStatus(caughtUp, raju, T, rupees).text], [0, "Paid this month"], "a payment clears the oldest shortfall first");
const mike: Terms = { style: "US_APR", rate: 18, rollover: "COMPOUND", start: "2026-08-15", monthly: 500 };
const ms = schedule(5000, [{ amount: 500, paidOn: "2026-09-09" }, { amount: 500, paidOn: "2026-10-11" }, { amount: 200, paidOn: "2026-11-11" }], mike, T);
assert.deepEqual([ms.months[0].interest, ms.months[3].due, ms.owed, ms.behind], [75, 800, 4065.87, 300], "18% APR with a $500 instalment");
const oliver = schedule(2000, [], { style: "UK_AER", rate: 6, rollover: "SIMPLE", start: "2026-09-15", monthly: null }, T);
assert.deepEqual([oliver.months[0].interest, oliver.behind], [9.74, 19.48], "6% AER is 0.487% a month");
assert.equal(schedule(500, [], { style: "IN_MONTHLY", rate: 1.5, rollover: "SIMPLE", start: "2026-12-05", monthly: null }, T).owed, 500, "not started yet");
assert.equal(schedule(300, [{ amount: 300, paidOn: "2026-10-15" }], { style: "UK_APR", rate: 0, rollover: "SIMPLE", start: "2026-08-15", monthly: 100 }, T).owed, 0, "paid off early");
assert.deepEqual([emi(5000000, "US_APR", 8.5, 240), emi(12000, "US_APR", 7.9, 60), emi(1200, "NONE", 0, 12), emi(0, "NONE", 0, 12)], [43391.16, 242.74, 100, null], "EMIs");
const hdfc: Terms = { style: "US_APR", rate: 8.5, rollover: "SIMPLE", start: "2025-09-15", monthly: 43391.16 };
const hs = schedule(5000000, Array.from({ length: 14 }, (_, k) => ({ amount: 43391.16, paidOn: after(hdfc.start, k, 5) })), hdfc, T);
assert.deepEqual([loanBalance(hs), monthsLeft(loanBalance(hs), hdfc)], [4883068.36, 226], "a home loan 14 EMIs in");
assert.equal(monthsLeft(1000, { ...hdfc, monthly: 5 }), Infinity, "an EMI below the interest never pays it off");
const hdfcNow = schedule(5000000, [...Array.from({ length: 14 }, (_, k) => ({ amount: 43391.16, paidOn: after(hdfc.start, k, 5) })), { amount: 43391.16, paidOn: T }], hdfc, T);
const thisMonthsInterest = hs.months.find((m) => m.current)!.interest;
assert.equal(loanBalance(hdfcNow), Math.round((4883068.36 - (43391.16 - thisMonthsInterest)) * 100) / 100, "this month's EMI lowers the balance at once");
assert.equal(loanBalance(schedule(1200, [{ amount: 100, paidOn: "2026-11-15" }], { style: "NONE", rate: 0, rollover: "SIMPLE", start: "2026-10-15", monthly: 100 }, T)), 1100, "no interest: the balance is what's left");
const car: Terms = { style: "US_APR", rate: 7.9, rollover: "SIMPLE", start: "2026-01-15", monthly: 242.74 };
const carPaid = [0, 1, 2, 3, 4, 5, 6, 8, 9].map((k) => ({ amount: k === 6 ? 100 : k === 8 ? 485.48 : 242.74, paidOn: after(car.start, k, 4) }));
const cs = schedule(12000, carPaid, car, T);
assert.equal(cs.behind, 142.74, "a short EMI stays behind until it's made up");
assert.deepEqual(storyMonths(cs).map((m) => (m.kind === "paid" || m.kind === "kept" ? `${m.kind} ${m.first}-${m.last}` : `${m.kind} ${m.n}`)), ["paid 1-6", "short 7", "short 8", "kept 9-10", "current 11"], "the story folds runs of months");
console.log("interest and loans: all checks pass");
