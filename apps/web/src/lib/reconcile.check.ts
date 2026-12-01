// npm run check:reconcile: statement reconciliation's sums (lib/reconcile.ts).
import assert from "node:assert/strict";
import { changesSince, confirmIsNew, MAX_CHANGES, candidates, difference, needsReview, statementSide } from "./reconcile";

// A bank account: the statement and Sarvix write the balance the same way.
assert.equal(difference(42310, "DEBIT", 41860), 450);
assert.equal(difference(42310, "SAVINGS", 42310), 0);
// To the cent, without float noise.
assert.equal(difference(0.3, "DEBIT", 0.1 + 0.2), 0);
assert.equal(difference(100.01, "DEBIT", 100), 0.01);
// A credit card: owed ₹5,000 on the statement is a -5,000 balance in Sarvix.
assert.equal(statementSide("CREDIT", -5000), 5000);
assert.equal(difference(5000, "CREDIT", -5000), 0);
assert.equal(difference(5000, "CREDIT", -4550), 450, "a ₹450 charge missing from Sarvix");
assert.equal(difference(-120, "CREDIT", 120), 0, "a card in credit");
// A confirmed period needs review only when the balance on its date has moved.
assert.equal(needsReview(42310, "DEBIT", 42310), false);
assert.equal(needsReview(42310, "DEBIT", 42309.99), true);
assert.equal(needsReview(5000, "CREDIT", -5000), false);
// Candidates: same amount, within ten days, nearest first; one after the statement date is marked.
const rows = [
  { id: "a", amount: 450, date: "2026-11-28" },
  { id: "b", amount: 450, date: "2026-12-02" },
  { id: "c", amount: 450, date: "2026-11-01" }, // too early
  { id: "d", amount: 451, date: "2026-11-30" }, // different amount
  { id: "e", amount: 450, date: "2026-11-30" },
];
assert.deepEqual(candidates(rows, -450, "2026-11-30").map((r) => [r.id, r.afterStatement]), [["e", false], ["a", false], ["b", true]]);
assert.deepEqual(candidates(rows, 0, "2026-11-30"), [], "nothing to explain");
// A period's history: a retry adds nothing, a different balance does; changes are the ones made after it was confirmed.
assert.equal(confirmIsNew(null, 10, 10), true);
assert.equal(confirmIsNew({ statementBalance: 10, appBalance: 10 }, 10, 10.001), false, "the same to the cent");
assert.equal(confirmIsNew({ statementBalance: 10, appBalance: 10 }, 10.01, 10.01), true);
assert.equal(confirmIsNew({ statementBalance: 10, appBalance: 10 }, 10, 11), true);
const at = (minute: number) => new Date(Date.UTC(2026, 11, 1, 10, minute));
assert.deepEqual(changesSince([
  { id: "before", createdAt: at(1), updatedAt: at(1) }, { id: "edited", createdAt: at(1), updatedAt: at(7) },
  { id: "added", createdAt: at(8), updatedAt: at(8) }, { id: "same moment", createdAt: at(1), updatedAt: at(5) },
], at(5)), [{ id: "added", action: "added", at: at(8).toISOString() }, { id: "edited", action: "edited", at: at(7).toISOString() }]);
assert.equal(changesSince(Array.from({ length: 300 }, (_, i) => ({ id: String(i), createdAt: at(9), updatedAt: at(9) })), at(5)).length, MAX_CHANGES);

console.log("reconcile: all checks pass");
