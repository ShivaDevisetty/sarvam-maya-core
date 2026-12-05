// npm run check:motionstate: overlay states (O05), the low-performance verdict (O38), goal celebrations (M19) and
// moving list items (O27) in lib/motionState.ts, and that the Flutter client keeps the same thresholds.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { moveBy, newlyReached, overlayStep, perfVerdict, PERF_MIN_SAMPLES, type OverlayState } from "./motionState";

// O05
let s: OverlayState = "idle";
for (const [event, want] of [["open", "opening"], ["opened", "open"], ["close", "closing"], ["close", "closing"], ["closed", "idle"]] as const) {
  s = overlayStep(s, event);
  assert.equal(s, want, `after ${event} the overlay should be ${want}`);
}
assert.equal(overlayStep("closing", "open"), "opening", "opening during the exit turns it round");
assert.equal(overlayStep("idle", "close"), "idle", "closing a closed overlay does nothing");
assert.equal(overlayStep("open", "closed"), "open", "a stray 'closed' doesn't hide an open overlay");
assert.equal(overlayStep("opening", "open"), "opening");

// O38
assert.equal(perfVerdict(Array(PERF_MIN_SAMPLES - 1).fill(50)), null, "too few frames: no verdict");
assert.equal(perfVerdict(Array(60).fill(16.7)), "full");
assert.equal(perfVerdict(Array(60).fill(8.3)), "full", "120 Hz is fine");
assert.equal(perfVerdict(Array(60).fill(40)), "lite");
assert.equal(perfVerdict(Array(60).fill(33.3)), "full", "a steady 30 Hz cap (Low Power Mode) isn't slowness");
assert.equal(perfVerdict([...Array(30).fill(25), ...Array(30).fill(45)]), "lite", "uneven frames around 33 ms are");
assert.equal(perfVerdict([...Array(40).fill(16.7), ...Array(20).fill(50)]), "lite", "a third of frames slow");
assert.equal(perfVerdict([...Array(55).fill(16.7), ...Array(5).fill(50)]), "full", "an occasional slow frame is fine");
assert.equal(perfVerdict([...Array(40).fill(16.7), 5000, 5000]), "full", "a paused tab isn't jank");

// M19
assert.deepEqual(newlyReached({}, [{ id: "a", reached: true }]).celebrate, [], "already reached when first seen: no party");
assert.deepEqual(newlyReached({ a: false }, [{ id: "a", reached: true }]).celebrate, ["a"]);
assert.deepEqual(newlyReached({ a: true }, [{ id: "a", reached: true }]).celebrate, [], "only once");
const two = newlyReached({ a: false, b: false }, [{ id: "a", reached: true }, { id: "b", reached: true }]);
assert.deepEqual(two, { celebrate: ["a"], next: { a: true, b: false } }, "two at once: one now, the other next time");
const r = newlyReached({ a: false, gone: false }, [{ id: "a", reached: false }]);
assert.deepEqual(r, { celebrate: [], next: { a: false } }, "removed goals are forgotten");

// O27
assert.deepEqual(moveBy([1, 2, 3], 0, 1), [2, 1, 3]);
assert.deepEqual(moveBy([1, 2, 3], 2, -1), [1, 3, 2]);
const same = [1, 2, 3];
assert.equal(moveBy(same, 0, -1), same);
assert.equal(moveBy(same, 2, 1), same);

// Flutter mirror
const dart = readFileSync(path.resolve(__dirname, "../../../mobile/lib/theme/motion_state.dart"), "utf8");
for (const needle of ["perfMinSamples = 30", "median > 25", "> 34", "> 0.25", "median >= 30 && median <= 36 && spread < 4", "seen[g.id] == false", "its turn comes next time"]) {
  assert.ok(dart.includes(needle), `motion_state.dart no longer has \`${needle}\` (keep it the same as lib/motionState.ts)`);
}
console.log("motionstate: overlay states, low-performance verdict, goal celebrations and list moves behave; Flutter matches");
