// Checks the plain-English quick add parser. Run: npm run check:quickadd
import assert from "node:assert/strict";
import { parseQuickAdd, ymd } from "./quickAdd";

const ref = new Date(2026, 9, 1, 10, 0); // Thu 1 Oct 2026, 10:00 local

let q = parseQuickAdd("Renew passport next Friday", ref);
assert.equal(q.title, "Renew passport");
assert.equal(ymd(q.date!), "2026-10-09");
assert.equal(q.hasTime, false);

q = parseQuickAdd("dentist tomorrow at 4pm !", ref);
assert.equal(q.title, "dentist");
assert.equal(ymd(q.date!), "2026-10-02");
assert.equal(q.date!.getHours(), 16);
assert.equal(q.hasTime, true);
assert.equal(q.important, true);

q = parseQuickAdd("Pay rent by Oct 5", ref);
assert.equal(q.title, "Pay rent");
assert.equal(ymd(q.date!), "2026-10-05");

q = parseQuickAdd("buy milk", ref);
assert.deepEqual([q.title, q.date], ["buy milk", null]);

q = parseQuickAdd("tomorrow", ref); // only a date: keep it as the title
assert.deepEqual([q.title, q.date], ["tomorrow", null]);

console.log("quick add checks passed");
