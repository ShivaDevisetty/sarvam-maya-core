// npm run check:more: Settings › More's rules (Auto Pay, Bill Splitter) and the old Settings links.
import assert from "node:assert/strict";
import { addMonths, billDue, dayKey, expenseDay, isPaidDate, nextDate, subscriptionDue, type AutoPayPrefs } from "./autoPay";
import { splitMinor, toMinor } from "./splitBill";
import { replacedSection } from "./settingsLinks";

const d = (s: string) => new Date(`${s}T00:00:00.000Z`);
const on: AutoPayPrefs = { on: true, repeating: true, subscriptions: true, oneOff: false, paidDate: "due", accountId: "acc", since: null };

// Bills: due today or earlier, unpaid, of a kind that's on.
assert.equal(billDue({ dueDate: d("2026-11-18"), paid: false, recurring: true }, "2026-11-19", on), true, "overdue repeating");
assert.equal(billDue({ dueDate: d("2026-11-19"), paid: false, recurring: true }, "2026-11-19", on), true, "due today");
assert.equal(billDue({ dueDate: d("2026-11-20"), paid: false, recurring: true }, "2026-11-19", on), false, "not yet due");
assert.equal(billDue({ dueDate: d("2026-11-18"), paid: true, recurring: true }, "2026-11-19", on), false, "already paid");
assert.equal(billDue({ dueDate: d("2026-11-18"), paid: false, recurring: false }, "2026-11-19", on), false, "one-off is off");
assert.equal(billDue({ dueDate: d("2026-11-18"), paid: false, recurring: false }, "2026-11-19", { ...on, oneOff: true }), true, "one-off on");
assert.equal(billDue({ dueDate: d("2026-11-18"), paid: false, recurring: true }, "2026-11-19", { ...on, on: false }), false, "Auto Pay off");
assert.equal(billDue({ dueDate: d("2026-03-18"), paid: false, recurring: true }, "2026-11-19", { ...on, since: "2026-11-19" }), false, "never replays bills overdue before Auto Pay was switched on");
assert.equal(billDue({ dueDate: d("2026-11-19"), paid: false, recurring: true }, "2026-11-19", { ...on, since: "2026-11-19" }), true, "due on the day it was switched on");

// Subscriptions: active, renewing, billed today or earlier.
const sub = { active: true, autoRenew: true, nextBillingDate: d("2026-11-17"), nextRenewal: null };
assert.equal(subscriptionDue(sub, "2026-11-19", on), true);
assert.equal(subscriptionDue({ ...sub, autoRenew: false }, "2026-11-19", on), false, "not renewing");
assert.equal(subscriptionDue({ ...sub, active: false }, "2026-11-19", on), false, "cancelled");
assert.equal(subscriptionDue({ ...sub, nextBillingDate: null, nextRenewal: d("2026-11-19") }, "2026-11-19", on), true, "nextRenewal alone");
assert.equal(subscriptionDue({ ...sub, nextBillingDate: d("2026-10-01"), nextRenewal: d("2026-12-15") }, "2026-11-19", on), false, "nextRenewal (the date Cashflow edits) wins over an old nextBillingDate");
assert.equal(subscriptionDue(sub, "2026-11-19", { ...on, since: "2026-11-18" }), false, "billed before Auto Pay was on");
assert.equal(subscriptionDue(sub, "2026-11-19", { ...on, subscriptions: false }), false, "switch off");

// Next dates, kept inside the month.
assert.equal(dayKey(addMonths(d("2026-01-31"), 1)), "2026-02-28");
assert.equal(dayKey(addMonths(d("2028-01-31"), 1)), "2028-02-29", "leap year");
assert.equal(dayKey(nextDate(d("2026-11-17"))), "2026-12-17");
assert.equal(dayKey(nextDate(d("2026-11-17"), "weekly")), "2026-11-24", "stored lower-case");
assert.equal(dayKey(nextDate(d("2026-11-17"), "yearly")), "2027-11-17", "yearly is a year, not a month");
assert.equal(dayKey(nextDate(d("2026-11-17"), "quarterly")), "2027-02-17");
assert.equal(dayKey(nextDate(d("2026-11-17"), "WEEKLY")), "2026-11-24", "any case");
assert.equal(dayKey(nextDate(d("2026-03-01"), "YEARLY")), "2027-03-01");
assert.equal(expenseDay(d("2026-11-17"), "2026-11-19", "due"), "2026-11-17");
assert.equal(expenseDay(d("2026-11-17"), "2026-11-19", "paid"), "2026-11-19");
assert.ok(isPaidDate("due") && isPaidDate("paid") && !isPaidDate("later"));

// Bill Splitter: parts always add up; leftovers go to the first people, you first.
assert.deepEqual(splitMinor(toMinor(3600), "equal", [0, 0, 0]), [120000, 120000, 120000]);
assert.deepEqual(splitMinor(100, "equal", [0, 0, 0]), [34, 33, 33], "a paisa left over goes to you");
assert.deepEqual(splitMinor(1000, "share", [2, 1, 1]), [500, 250, 250]);
assert.deepEqual(splitMinor(1001, "share", [1, 0, 1]), [501, 0, 500], "nobody with no share gets a leftover");
assert.deepEqual(splitMinor(1000, "amount", [600, 400]), [600, 400]);
assert.equal(typeof splitMinor(1000, "amount", [600, 300]), "string", "amounts must add up");
assert.equal(typeof splitMinor(1000, "equal", [0]), "string", "needs someone else");
assert.equal(typeof splitMinor(0, "equal", [0, 0]), "string", "needs a total");
assert.equal(typeof splitMinor(1000, "share", [0, 0]), "string", "needs a share");
assert.equal(typeof splitMinor(1000, "share", [1001, 1]), "string", "shares stay small, so the maths stays exact");
assert.equal(toMinor(19.99), 1999);

// Old links.
const cashflow = { section: "modules", module: "cashflow" };
assert.deepEqual(replacedSection("activity", null), cashflow);
assert.deepEqual(replacedSection("cashew-settings", null), cashflow);
assert.deepEqual(replacedSection("more", null), cashflow);
assert.deepEqual(replacedSection("backup", null), { section: "data" });
assert.deepEqual(replacedSection("preferences", null), { section: "region" });
assert.deepEqual(replacedSection("budget-tools", "about"), { section: "about" });
assert.deepEqual(replacedSection("budget-tools", "notifications"), { section: "notifications" });
assert.deepEqual(replacedSection("budget-tools", "constructor"), cashflow, "no inherited keys");
assert.deepEqual(replacedSection("budget-tools", null), cashflow);
for (const current of ["modules", "region", "data", "notifications", "account", null]) {
  assert.equal(replacedSection(current, null), null, `${current} stays`);
}

console.log("moreActions: all checks pass");
