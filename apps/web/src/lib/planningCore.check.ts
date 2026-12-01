import assert from "node:assert/strict";
import { affordByDate, affordability, balanceWarnings, goalReserve, nextPaydayAfter, obligationTotal, renewalsBetween, safeToSpend, safeUntilPayday } from "./planningCore";
import { isPaySchedule, nextPayday, paydaysBetween, scheduleOf, setAside, type PaySchedule } from "./paySchedule";

assert.equal(obligationTotal([{ amount: 100, daysFromToday: 3 }, { amount: 40, daysFromToday: 31 }, { amount: -5, daysFromToday: 2 }], 30), 100);
assert.equal(safeToSpend(1000, 2000, 1200, 150), Math.max(0, 1000 + (800 / 4.345) - 150));
assert.deepEqual(affordability(300, 250), { affordable: true, remaining: 50 });
assert.deepEqual(affordability(300, 350), { affordable: false, remaining: -50 });
assert.equal(safeToSpend(0, 100, 1000, 0), 0);
assert.equal(safeToSpend(100, 0, 0, 250), 0);
assert.equal(goalReserve([{ targetAmount: 1000, saved: 400 }, { targetAmount: 100, saved: 120 }]), 600);
// By a date (#6): a bill due inside the window counts, one after it doesn't; the run-rate scales with the days.
const bills = [{ amount: 300, daysFromToday: 10 }, { amount: 500, daysFromToday: 40 }];
const soon = affordByDate(1000, 0, 0, bills, 600, 30);
assert.equal(soon.obligations, 300);
assert.equal(soon.safe, 700);
assert.deepEqual([soon.affordable, soon.remaining], [true, 100]);
const later = affordByDate(1000, 0, 0, bills, 600, 45);
assert.equal(later.obligations, 800);
assert.deepEqual([later.affordable, later.remaining], [false, -400]);
assert.equal(affordByDate(1000, 0, 0, bills, 0, -3).horizon, 1, "a past or empty date counts as tomorrow");

// Safe until payday. The next payday is after today: on payday itself the pay has arrived, so the window runs a month.
assert.equal(nextPaydayAfter("2026-11-28", 1), "2026-12-01");
assert.equal(nextPaydayAfter("2026-11-14", 15), "2026-11-15");
assert.equal(nextPaydayAfter("2026-11-15", 15), "2026-12-15", "payday today: the next one");
assert.equal(nextPaydayAfter("2026-12-31", 1), "2027-01-01", "across the year");
assert.equal(nextPaydayAfter("2026-01-31", 28), "2026-02-28");
// Renewals repeat by their cycle inside the window; a 31st falls on a shorter month's last day; unknown cycles once.
assert.deepEqual(renewalsBetween("2026-11-03", "weekly", "2026-11-03", "2026-11-24"), ["2026-11-03", "2026-11-10", "2026-11-17", "2026-11-24"]);
assert.deepEqual(renewalsBetween("2026-10-20", "WEEKLY", "2026-11-01", "2026-11-12"), ["2026-11-03", "2026-11-10"], "a past next-renewal date rolls forward");
assert.deepEqual(renewalsBetween("2026-01-31", "monthly", "2026-02-01", "2026-03-31"), ["2026-02-28", "2026-03-31"]);
assert.deepEqual(renewalsBetween("2026-12-05", "quarterly", "2026-11-28", "2027-01-15"), ["2026-12-05"]);
assert.deepEqual(renewalsBetween("2026-12-05", "yearly", "2026-11-28", "2026-12-04"), []);
assert.deepEqual(renewalsBetween("2026-12-05", "fortnightly", "2026-11-28", "2026-12-31"), ["2026-12-05"]);

const day = "2026-11-24"; // payday 1: the window is 25 Nov to 1 Dec, both counted
const debit = { id: "hdfc", name: "HDFC", kind: "DEBIT", balance: 18500, archived: false };
const base = { today: day, payday: 1, accounts: [debit], bills: [], subscriptions: [], goals: [] };
// The India example: ₹18,500 in a spending account and ₹3,000 of it moved into the goal's savings account.
const india = safeUntilPayday({
  ...base,
  accounts: [{ ...debit, balance: 15500 }, { id: "rd", name: "Goal savings", kind: "SAVINGS", balance: 3000, archived: false }],
  bills: [{ name: "EMI", amount: 6000, dueDate: "2026-11-28", paid: false }, { name: "Rent", amount: 3500, dueDate: "2026-12-01", paid: false }],
  goals: [{ name: "Diwali", accountId: "rd", saved: 3000 }],
})!;
assert.deepEqual([india.payday, india.days, india.balance, india.dueTotal, india.reserveTotal, india.safe, india.shortfall], ["2026-12-01", 7, 18500, 9500, 3000, 6000, false]);
// Before the ₹3,000 transfer the same bills leave ₹9,000; the transfer lowers it by ₹3,000, once.
const beforeTransfer = safeUntilPayday({ ...base, bills: india.due.map((row) => ({ name: row.name, amount: row.amount, dueDate: row.date, paid: false })), goals: [{ name: "Diwali", accountId: "rd", saved: 0 }] })!;
assert.equal(beforeTransfer.safe, 9000);
assert.equal(beforeTransfer.safe - india.safe, 3000);
// Goal money in an account that isn't counted (an investment), or with no account, isn't taken off again.
const elsewhere = safeUntilPayday({ ...base, accounts: [debit, { id: "mf", name: "Funds", kind: "INVESTMENT", balance: 50000, archived: false }], goals: [{ name: "House", accountId: "mf", saved: 50000 }, { name: "Gift", accountId: null, saved: 900 }] })!;
assert.deepEqual([elsewhere.balance, elsewhere.reserveTotal, elsewhere.safe, elsewhere.goalsWithoutAccount], [18500, 0, 18500, 1]);
// Two goals on one account take at most what it holds.
const shared = safeUntilPayday({ ...base, goals: [{ name: "A", accountId: "hdfc", saved: 18500 }, { name: "B", accountId: "hdfc", saved: 18500 }] })!;
assert.deepEqual([shared.reserveTotal, shared.safe, shared.reserves.length], [18500, 0, 1]);
// The payday boundary: due on payday counts, the day after doesn't; a paid bill doesn't; an overdue unpaid one does.
const edges = safeUntilPayday({ ...base, bills: [
  { name: "On payday", amount: 100, dueDate: "2026-12-01", paid: false },
  { name: "After payday", amount: 200, dueDate: "2026-12-02", paid: false },
  { name: "Already paid", amount: 400, dueDate: "2026-11-26", paid: true },
  { name: "Overdue", amount: 800, dueDate: "2026-11-20T00:00:00.000Z", paid: false },
] })!;
assert.deepEqual(edges.due.map((row) => [row.name, row.overdue]), [["Overdue", true], ["On payday", false]]);
assert.equal(edges.dueTotal, 900);
// Renewals: each weekly one in the window counts; an inactive subscription doesn't.
const renewals = safeUntilPayday({ ...base, subscriptions: [
  { name: "Milk", amount: 210, nextRenewal: "2026-11-24", billingCycle: "weekly", active: true },
  { name: "Old", amount: 999, nextRenewal: "2026-11-25", billingCycle: "monthly", active: false },
] })!;
assert.deepEqual(renewals.due.map((row) => row.date), ["2026-11-24", "2026-12-01"]);
assert.equal(renewals.dueTotal, 420);
// A repeating bill repeats monthly (lib/autoPay.ts, nextDate): due today and again on payday, it counts twice. A one-off
// bill counts once; a paid repeating one isn't projected (Auto Pay adds the next one as its own bill).
const twice = safeUntilPayday({ ...base, today: "2026-11-01", bills: [
  { name: "Rent", amount: 500, dueDate: "2026-11-01", paid: false, recurring: true },
  { name: "One-off", amount: 70, dueDate: "2026-11-01", paid: false, recurring: false },
  { name: "Paid", amount: 900, dueDate: "2026-11-01", paid: true, recurring: true },
] })!;
assert.deepEqual(twice.due.map((row) => [row.name, row.date]), [["One-off", "2026-11-01"], ["Rent", "2026-11-01"], ["Rent", "2026-12-01"]]);
assert.equal(twice.dueTotal, 1070);
// An overdue repeating bill: what's overdue, plus the one that falls in the window.
const late = safeUntilPayday({ ...base, bills: [{ name: "EMI", amount: 100, dueDate: "2026-10-28", paid: false, recurring: true }] })!;
assert.deepEqual(late.due.map((row) => [row.date, row.overdue]), [["2026-10-28", true], ["2026-11-28", false]]);
// A shortfall: more due than the accounts hold, shown as a negative amount, not floored at zero.
const short = safeUntilPayday({ ...base, accounts: [{ ...debit, balance: 1000.1 }], bills: [{ name: "School fees", amount: 1500.2, dueDate: "2026-11-30", paid: false }] })!;
assert.deepEqual([short.safe, short.shortfall], [-500.1, true]);
// Archived and credit accounts aren't counted; no payday saved means nothing to work out.
assert.equal(safeUntilPayday({ ...base, accounts: [debit, { ...debit, id: "old", archived: true }, { ...debit, id: "card", kind: "CREDIT", balance: -2000 }] })!.balance, 18500);
assert.equal(safeUntilPayday({ ...base, payday: null }), null);
// Pay schedules: all five ways, across months, years, leap days and both sides of the anchor.
const weekly: PaySchedule = { cadence: "weekly", anchor: "2026-12-04", days: [] }, fortnight: PaySchedule = { cadence: "biweekly", anchor: "2026-12-04", days: [] };
const semi: PaySchedule = { cadence: "twice-monthly", anchor: null, days: [15, 31] }, monthly: PaySchedule = { cadence: "monthly", anchor: null, days: [31] };
const byHand: PaySchedule = { cadence: "irregular", anchor: "2026-12-20", days: [] };
assert.deepEqual(paydaysBetween(weekly, "2026-12-01", "2026-12-25"), ["2026-12-04", "2026-12-11", "2026-12-18", "2026-12-25"]);
assert.deepEqual(paydaysBetween(weekly, "2026-12-04", "2026-12-11"), ["2026-12-11"], "a payday today has been paid");
assert.deepEqual(paydaysBetween(fortnight, "2026-10-01", "2026-11-10"), ["2026-10-09", "2026-10-23", "2026-11-06"], "before the anchor too");
assert.deepEqual(paydaysBetween(fortnight, "2026-12-30", "2027-01-20"), ["2027-01-01", "2027-01-15"], "across the year");
assert.deepEqual(paydaysBetween(semi, "2027-01-31", "2027-03-01"), ["2027-02-15", "2027-02-28"], "31 falls on February's last day");
assert.deepEqual(paydaysBetween({ ...semi, days: [30, 31] }, "2028-02-01", "2028-02-29"), ["2028-02-29"], "two days on one date pay once");
assert.deepEqual(paydaysBetween(monthly, "2026-04-01", "2026-05-31"), ["2026-04-30", "2026-05-31"]);
assert.equal(nextPayday(weekly, "2026-12-04"), "2026-12-11");
assert.equal(nextPayday(monthly, "2026-12-31"), "2027-01-31");
assert.equal(nextPayday(byHand, "2026-12-19"), "2026-12-20");
assert.equal(nextPayday(byHand, "2026-12-20"), null, "past: typed again, never guessed");
assert.equal(nextPayday({ ...byHand, anchor: "2027-06-01" }, "2026-12-01"), "2027-06-01", "however far ahead");
assert.equal(nextPayday(scheduleOf({ payday: 1 }), "2026-11-28"), "2026-12-01", "a plan saved before schedules");
for (const good of [weekly, fortnight, semi, monthly, byHand]) assert.ok(isPaySchedule(good), good.cadence);
for (const bad of [null, [], "weekly", { ...weekly, anchor: null }, { ...weekly, anchor: "2026-02-30" }, { ...weekly, days: [1] }, { ...semi, days: [15] }, { ...semi, days: [31, 15] }, { ...semi, days: [15, 15] }, { ...monthly, days: [0] }, { ...monthly, days: [32] }, { ...monthly, days: [1.5] }, { ...byHand, anchor: "soon" }, { ...byHand, anchor: "0202-12-20" }, { ...weekly, anchor: "9999-12-31" }, { ...weekly, cadence: "daily" }]) assert.equal(isPaySchedule(bad), false, JSON.stringify(bad));
// Each payday's set-aside, rounded up to the cent; none when no payday comes before the date.
assert.deepEqual(setAside(100_000, 40_000, "2026-12-25", "2026-12-01", weekly), { leftMinor: 60_000, paydays: 4, perPaydayMinor: 15_000 });
assert.equal(setAside(100_00, 0, "2027-02-28", "2026-12-01", semi).perPaydayMinor, Math.ceil(10000 / 6));
assert.deepEqual(setAside(5_000, 9_000, "2026-12-25", "2026-12-01", weekly), { leftMinor: 0, paydays: 4, perPaydayMinor: 0 });
assert.deepEqual(setAside(5_000, 0, "2026-12-03", "2026-12-01", weekly), { leftMinor: 5_000, paydays: 0, perPaydayMinor: null });
assert.equal(setAside(5_000, 0, "2026-11-01", "2026-12-01", weekly).perPaydayMinor, null, "a date that has passed");
for (const schedule of [weekly, fortnight, semi, monthly, byHand]) assert.ok(setAside(5_000, 0, "9999-12-31", "2026-12-01", schedule).paydays >= 1, `${schedule.cadence}: a goal in the year 9999`);
// Safe until payday takes the schedule's next payday; a hand-typed one that has passed gives no figure.
assert.equal(safeUntilPayday({ ...base, payday: "2026-11-27" })?.days, 3);
assert.equal(safeUntilPayday({ ...base, payday: "2026-11-24" }), null);
assert.equal(safeUntilPayday({ ...base, payday: 1 })?.payday, safeUntilPayday({ ...base, payday: "2026-12-01" })?.payday);
assert.equal(safeUntilPayday({ ...base, payday: "2026-11-27", bills: [{ name: "Rent", amount: 3500, dueDate: "2026-12-01", paid: false }] })?.dueTotal, 0, "due after the weekly payday");

// Warnings about the balance the figure starts from.
const seen = { name: "HDFC", kind: "DEBIT", archived: false, balance: 100, txCount: 4, lastActivity: "2026-11-20" };
assert.deepEqual(balanceWarnings(day, [seen]), []);
assert.deepEqual(balanceWarnings(day, []), [{ kind: "none", names: [] }]);
assert.deepEqual(balanceWarnings(day, [{ ...seen, kind: "CREDIT" }, { ...seen, archived: true }]), [{ kind: "none", names: [] }]);
assert.deepEqual(balanceWarnings(day, [{ ...seen, lastActivity: "2026-10-25" }]), [], "30 days is still fresh");
assert.deepEqual(balanceWarnings(day, [{ ...seen, lastActivity: "2026-10-24" }]), [{ kind: "stale", names: ["HDFC"], days: 31 }]);
assert.deepEqual(balanceWarnings(day, [{ ...seen, balance: 0, txCount: 0, lastActivity: null }]), [{ kind: "empty", names: ["HDFC"] }]);
assert.deepEqual(balanceWarnings(day, [{ ...seen, balance: 0, lastActivity: "2026-01-01" }]), []);

console.log("planning calculations: all checks pass");
