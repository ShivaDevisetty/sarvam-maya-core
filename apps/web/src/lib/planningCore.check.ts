import assert from "node:assert/strict";
import { affordability, goalReserve, obligationTotal, safeToSpend } from "./planningCore";

assert.equal(obligationTotal([{ amount: 100, daysFromToday: 3 }, { amount: 40, daysFromToday: 31 }, { amount: -5, daysFromToday: 2 }], 30), 100);
assert.equal(safeToSpend(1000, 2000, 1200, 150), Math.max(0, 1000 + (800 / 4.345) - 150));
assert.deepEqual(affordability(300, 250), { affordable: true, remaining: 50 });
assert.deepEqual(affordability(300, 350), { affordable: false, remaining: -50 });
assert.equal(safeToSpend(0, 100, 1000, 0), 0);
assert.equal(safeToSpend(100, 0, 0, 250), 0);
assert.equal(goalReserve([{ targetAmount: 1000, saved: 400 }, { targetAmount: 100, saved: 120 }]), 600);
console.log("planning calculations: all checks pass");
