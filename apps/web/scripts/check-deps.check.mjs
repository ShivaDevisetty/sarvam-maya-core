// npm run check:depgate: the dependency gate's rules, without the network.
import assert from "node:assert/strict";
import { advisories, blocking } from "./check-deps.mjs";

const report = { vulnerabilities: {
  postcss: { severity: "high", via: [{ source: 1, url: "https://github.com/advisories/GHSA-aaaa-bbbb-cccc", severity: "high", title: "XSS" }] },
  next: { severity: "moderate", via: ["postcss"] },
  lodash: { severity: "critical", via: [{ source: 2, url: "https://github.com/advisories/GHSA-dddd-eeee-ffff", severity: "critical", title: "RCE" }] },
  qs: { severity: "moderate", via: [{ source: 3, url: "https://github.com/advisories/GHSA-1111-2222-3333", severity: "moderate", title: "DoS" }] },
} };
const found = advisories(report);
assert.deepEqual(found.map((f) => f.id).sort(), ["GHSA-1111-2222-3333", "GHSA-aaaa-bbbb-cccc", "GHSA-dddd-eeee-ffff"], "a package that only points at another adds nothing");

const ids = (list) => list.map((f) => f.id).sort();
assert.deepEqual(ids(blocking(found, [])), ["GHSA-aaaa-bbbb-cccc", "GHSA-dddd-eeee-ffff"], "high and critical block; moderate doesn't");
const reviewed = [{ id: "GHSA-aaaa-bbbb-cccc", reason: "build-time only", until: "2026-12-07" }];
assert.deepEqual(ids(blocking(found, reviewed, "2026-11-07")), ["GHSA-dddd-eeee-ffff"], "a reviewed advisory passes until its date");
assert.deepEqual(ids(blocking(found, reviewed, "2026-12-08")), ["GHSA-aaaa-bbbb-cccc", "GHSA-dddd-eeee-ffff"], "past its date it blocks again");
assert.deepEqual(ids(blocking(found, [{ id: "GHSA-aaaa-bbbb-cccc", until: "2026-12-07" }], "2026-11-07")), ["GHSA-aaaa-bbbb-cccc", "GHSA-dddd-eeee-ffff"], "an entry without a reason doesn't count");

console.log("dependency gate checks passed");
