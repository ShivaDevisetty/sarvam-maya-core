// npm run check:journey: My Journey's rules (lib/journey.ts), without a database.
import assert from "node:assert/strict";
import { BIOMES, biomeOf, byTimeline, featured, landmarkOf, LANDMARKS, progressLabel, horizonOf, inTab, markerPosition, parseMetrics, parseMilestone, progressOf, REALM, resumeOf, yearsOf } from "./journey";
import { JOURNEY_SEED } from "../../prisma/journeySeedData";

// A full create needs a title, a category and a year; the rest has defaults.
const ok = parseMilestone({ title: " Gold treasury ", category: "ASSET_GOAL", subCategory: "GOLD", year: "2024-2030", metrics: { currentGrams: "140", targetGrams: 250, junk: 1 }, skillsOrTags: "24K, bullion, 24K" });
assert.ok("data" in ok, "a valid milestone passes");
if ("data" in ok) {
  assert.equal(ok.data.title, "Gold treasury");
  assert.equal(ok.data.status, "COMPLETED", "status defaults to completed");
  assert.deepEqual(ok.data.metrics, { currentGrams: 140, targetGrams: 250 }, "only this kind's metrics are kept, as numbers");
  assert.deepEqual(ok.data.skillsOrTags, ["24K", "bullion"], "tags are trimmed and kept once");
  assert.equal(ok.data.description, "", "no description is an empty one");
}
assert.ok("error" in parseMilestone({ category: "CAREER", year: "2020" }), "a title is required");
assert.ok("error" in parseMilestone({ title: "x", category: "SPACE", year: "2020" }), "an unknown category is refused");
assert.ok("error" in parseMilestone({ title: "x", category: "CAREER", subCategory: "GOLD", year: "2020" }), "a kind from another category is refused");
for (const year of ["2004", "2016-2020", "2016 – 2020", "2030+"]) assert.ok("data" in parseMilestone({ title: "x", category: "CAREER", year }), `${year} is a year`);
for (const year of ["", "20", "next year", "2020-2016"]) assert.ok("error" in parseMilestone({ title: "x", category: "CAREER", year }), `"${year}" isn't`);
assert.ok("error" in parseMilestone({ title: "x", category: "CAREER", year: "2020", status: "DONE" }), "an unknown status is refused");

// An update checks only what it sends, against the record's own category and kind.
const update = parseMilestone({ metrics: { currentGrams: 150 } }, true, { category: "ASSET_GOAL", subCategory: "GOLD" });
assert.deepEqual("data" in update && update.data, { metrics: { currentGrams: 150 } }, "logging gold changes only the metrics");
assert.ok("error" in parseMilestone({ subCategory: "HOME" }, true, { category: "CAREER", subCategory: "JOB" }), "a kind has to fit the record's category");
assert.ok("error" in parseMilestone({ title: " " }, true), "an update can't blank the title");
assert.ok("error" in parseMilestone({ realmCoordinates: { x: 2000, y: 1 } }, true), "map positions stay on the map");

// Metrics
assert.equal(parseMetrics({ currentGrams: -1 }, "GOLD"), "Gold held must be a number of 0 or more");
assert.equal(parseMetrics({ anything: 1 }, null), null, "a milestone without a kind keeps no metrics");

// Progress bars
assert.deepEqual(progressOf({ subCategory: "GOLD", metrics: { currentGrams: 140, targetGrams: 250 } }), { current: 140, target: 250, ratio: 0.56 });
assert.equal(progressOf({ subCategory: "HOME", metrics: { stage: 9, totalStages: 6 } })?.ratio, 1, "progress stops at 100%");
assert.equal(progressOf({ subCategory: "GOLD", metrics: { currentGrams: 10 } }), null, "no target, no bar");
assert.equal(progressOf({ subCategory: "JOB", metrics: null }), null, "kinds without a goal have no bar");

// Years, timeline and horizons
assert.deepEqual(yearsOf("2016-2020"), { from: 2016, to: 2020 });
assert.deepEqual(yearsOf("2030+"), { from: 2030, to: 2030 });
const list = [{ title: "B", year: "2020", sortOrder: 0 }, { title: "A", year: "2004", sortOrder: 0 }, { title: "C", year: "2016-2020", sortOrder: 0 }];
assert.deepEqual(byTimeline(list).map((m) => m.title), ["A", "C", "B"], "oldest first, by first year");
assert.equal(horizonOf("2027", 2026), "1-year");
assert.equal(horizonOf("2027-2029", 2026), "3-year");
assert.equal(horizonOf("2035+", 2026), "10-year");

// Tabs and resume
assert.equal(inTab("horizons", { category: "ASSET_GOAL", status: "WISHLIST" }), true, "wishlist goals show under horizons");
assert.equal(inTab("assets", { category: "CAREER", status: "COMPLETED" }), false);
const resume = resumeOf([
  { category: "CAREER", year: "2018", sortOrder: 0, title: "Engineer", skillsOrTags: ["TypeScript"], status: "COMPLETED" },
  { category: "CAREER", year: "2022", sortOrder: 0, title: "Lead", skillsOrTags: ["TypeScript", "Architecture"], status: "IN_PROGRESS" },
  { category: "CAREER", year: "2030", sortOrder: 0, title: "CTO", skillsOrTags: [], status: "WISHLIST" },
  { category: "SPORTS_HOBBIES", year: "2019", sortOrder: 0, title: "Riding", skillsOrTags: ["Equestrian"], status: "COMPLETED" },
]);
assert.deepEqual(resume.experience.map((m) => m.title), ["Lead", "Engineer"], "newest first, wishes left out");
assert.deepEqual(resume.skills, ["Architecture", "Equestrian", "TypeScript"], "every skill once, sorted");

// The Living Realm: each kind of milestone has its area, a saved position wins, markers stay on the map.
const at = (category: string, subCategory: string | null = null, status = "COMPLETED", realmCoordinates: unknown = null) => biomeOf({ category, subCategory, status, realmCoordinates });
assert.equal(at("EDUCATION", "SCHOOL"), "meadows", "first school is in the meadows");
assert.equal(at("EDUCATION", "DEGREE"), "grove");
assert.equal(at("CAREER", "JOB"), "valley");
assert.equal(at("ASSET_GOAL", "GOLD"), "estate");
assert.equal(at("SPORTS_HOBBIES", "HORSE_RIDING"), "arena");
assert.equal(at("ACHIEVEMENT"), "citadel");
assert.equal(at("CAREER", "JOB", "WISHLIST"), "peaks", "wishes live on the peaks");
assert.equal(at("CAREER", "JOB", "COMPLETED", { x: 1, y: 1, biome: "arena" }), "arena", "a saved area wins");
assert.equal(at("CAREER", "JOB", "COMPLETED", { biome: "moon" }), "valley", "an unknown saved area is ignored");
assert.deepEqual(markerPosition({ realmCoordinates: { x: 10, y: 20 } }, "valley", 3), { x: 10, y: 20 }, "a saved position is used as it is");
for (const b of BIOMES) for (let n = 0; n < 40; n++) {
  const p = markerPosition({}, b.id, n);
  assert.ok(p.x >= 20 && p.x <= REALM.width - 20 && p.y >= 20 && p.y <= REALM.height - 20, `marker ${n} of ${b.id} stays on the map`);
}
assert.notDeepEqual(markerPosition({}, "estate", 0), markerPosition({}, "estate", 1), "markers in one area don't sit on each other");

// Landmarks: the Estate's three, each landmark on the map, and what a pill says.
const lm = (category: string, subCategory: string | null, status = "IN_PROGRESS") => landmarkOf({ category, subCategory, status });
assert.equal(lm("ASSET_GOAL", "CAR"), "motor", "cars by the pavilion");
assert.equal(lm("ASSET_GOAL", "GOLD"), "treasury", "gold in the treasury");
assert.equal(lm("ASSET_GOAL", "HOME"), "villa");
assert.equal(lm("ASSET_GOAL", "SAVINGS"), "villa");
assert.equal(lm("ASSET_GOAL", "GOLD", "WISHLIST"), "peaks", "a wished-for asset is a horizon");
assert.equal(lm("CAREER", "JOB"), "valley", "outside the Estate a landmark is its area");
for (const l of LANDMARKS) assert.ok(l.x > 40 && l.x < REALM.width - 40 && l.y > 40 && l.y < REALM.height - 40, `${l.id} is on the map`);
const pick = [{ status: "COMPLETED", year: "2022", sortOrder: 0, title: "Lead" }, { status: "IN_PROGRESS", year: "2025+", sortOrder: 0, title: "Founder" }, { status: "COMPLETED", year: "2020", sortOrder: 0, title: "Engineer" }];
assert.equal(featured(pick)?.title, "Founder", "what's in progress leads");
assert.equal(featured(pick.filter((m) => m.status === "COMPLETED"))?.title, "Lead", "else the newest");
assert.equal(featured([]), null);
const fmt = { percent: (r: number) => `${Math.round(r * 100)}%`, number: (n: number) => String(n) };
assert.equal(progressLabel({ subCategory: "HOME", metrics: { stage: 13, totalStages: 20 } }, fmt), "65% built");
assert.equal(progressLabel({ subCategory: "CAR", metrics: { saved: 49500, target: 110000 } }, fmt), "45% saved");
assert.equal(progressLabel({ subCategory: "GOLD", metrics: { currentGrams: 140, targetGrams: 250 } }, fmt), "140 g / 250 g");
assert.equal(progressLabel({ subCategory: "JOB", metrics: null }, fmt), null);

// The starter journey (prisma/journeySeedData.ts) passes the API's own rules, and every landmark gets something.
for (const m of JOURNEY_SEED) assert.ok("data" in parseMilestone(m as Record<string, unknown>), `seed "${m.title}" is valid`);
const seeded = new Set(JOURNEY_SEED.map((m) => landmarkOf({ ...m, subCategory: m.subCategory ?? null, status: m.status ?? "COMPLETED" })));
for (const l of LANDMARKS) assert.ok(seeded.has(l.id), `the seed fills ${l.id}`);

console.log("journey checks passed");
