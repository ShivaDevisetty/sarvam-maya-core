import assert from "node:assert/strict";
import { affordByDate, affordability, goalReserve, obligationTotal, safeToSpend } from "./planningCore";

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
console.log("planning calculations: all checks pass");
