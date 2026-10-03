// npm run check:fitness — typo detection for weigh-ins and diet-phase maths.
import assert from "node:assert/strict";
import { currentPhase, phaseProgress, suspectWeighIns, weightOn, type Phase, type WeighIn } from "./fitnessLog";

const w = (id: string, day: string, kg: number): WeighIn => ({ id, day, kg, fatPct: null });
const real = [w("a", "2026-08-05", 84.2), w("b", "2026-08-12", 83.8), w("c", "2026-08-19", 83.3), w("d", "2026-09-16", 81.5), w("x", "2026-09-18", 44), w("e", "2026-09-23", 81.1), w("f", "2026-09-30", 80.6)];
assert.deepEqual([...suspectWeighIns(real)], ["x"], "44 kg between 81 kg entries is flagged, nothing else");
assert.equal(suspectWeighIns([w("a", "2026-01-01", 80), w("b", "2026-01-08", 79)]).size, 0, "too few neighbours: never flag");
assert.equal(suspectWeighIns([w("a", "2026-01-01", 90), w("b", "2026-03-01", 86), w("c", "2026-06-01", 82), w("d", "2026-09-01", 78)]).size, 0, "steady loss is not a typo");

const p = (id: string, startDate: string, endDate: string | null): Phase => ({ id, kcalPerDay: 2000, startDate, endDate, notes: null });
const today = "2026-10-02";
assert.equal(currentPhase([p("old", "2026-06-01", "2026-08-31"), p("now", "2026-09-01", "2026-11-30")], today)?.id, "now");
assert.equal(currentPhase([p("old", "2026-06-01", "2026-08-31")], today), null, "ended diets are history");
assert.equal(currentPhase([p("soon", "2026-10-10", null)], today), null, "a future diet is not current yet");
assert.equal(currentPhase([p("open", "2026-09-01", null)], today)?.id, "open", "open-ended");
assert.deepEqual(phaseProgress(p("now", "2026-09-01", "2026-11-30"), today), { day: 32, total: 91, left: 59, pct: 32 / 91 });
assert.equal(phaseProgress(p("open", "2026-09-01", null), today).total, null);

assert.equal(weightOn(real, "2026-09-01")?.kg, 83.3, "last weigh-in before the diet started");
assert.equal(weightOn(real, "2026-09-20", new Set(["x"]))?.kg, 81.5, "typos are skipped");
assert.equal(weightOn(real, "2026-01-01"), null);
console.log("check:fitness passed");
