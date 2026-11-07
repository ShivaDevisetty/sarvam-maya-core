// Which review records count for the review gates (registry.mjs, countsForGate): waivers, and "skill" records whose
// skill the Skill hook logged in the same session. Manual records never count.
//   node .claude/scripts/registry.check.mjs
import assert from "node:assert/strict";
import { countsForGate } from "./registry.mjs";

const runs = [{ skill: "design-review", session: "s-1111111" }];
const counts = (r) => countsForGate(r, runs);

assert.equal(counts({ skill: "design-review", method: "manual", skip: "the user waived it" }), true, "a waiver counts");
assert.equal(counts({ skill: "design-review", method: "skill", session: "s-1111111" }), true, "skill run in the same session");
assert.equal(counts({ skill: "design-review", method: "skill", session: "s-2222222" }), false, "skill run in another session");
assert.equal(counts({ skill: "break-ui", method: "skill", session: "s-1111111" }), false, "another skill ran in that session");
assert.equal(counts({ skill: "design-review", method: "manual", session: "s-1111111" }), false, "manual never counts");
assert.equal(counts({ skill: "design-review", method: "manual" }), false, "manual without a session");
assert.equal(counts({ skill: "design-review" }), false, "no method at all");
assert.equal(counts({ skill: "design-review", method: "skill", legacy: true }), true, "legacy skill record (before the run log)");
assert.equal(counts({ skill: "design-review", method: "skill" }), false, "skill without a session or legacy flag");
console.log("registry: all checks passed");
