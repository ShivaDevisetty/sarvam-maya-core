// Checks the buddy outfit rules. Run: npm run check:buddy
import assert from "node:assert/strict";
import { autoOutfit, festivalFor, OUTFIT_IDS, ROTATE_MS, ROTATION } from "./buddyOutfits";

assert.equal(new Set(OUTFIT_IDS).size, OUTFIT_IDS.length, "outfit ids are unique");
assert.equal(OUTFIT_IDS.length, 29);
// Fixed-date festivals and feed-based ones
assert.equal(festivalFor(new Date(2026, 11, 25))?.id, "santa");
assert.equal(festivalFor(new Date(2026, 0, 14))?.id, "sankranti");
assert.equal(festivalFor(new Date(2026, 10, 8), ["Diwali/Deepavali"])?.id, "diwali");
assert.equal(festivalFor(new Date(2026, 2, 4), ["Holi"])?.id, "holi");
assert.equal(festivalFor(new Date(2026, 2, 3), ["Holika Dahana"]), null); // not Holi itself
assert.equal(festivalFor(new Date(2026, 5, 10)), null);
// Automatic: a festival wins all day; otherwise the rotation moves on every 5 minutes and never shows a festival
assert.equal(autoOutfit(new Date(2026, 9, 31, 15, 0)).id, "halloween");
const t = new Date(2026, 5, 10, 12, 0).getTime();
const a = autoOutfit(new Date(t)), b = autoOutfit(new Date(t + ROTATE_MS));
assert.notEqual(a.id, b.id);
assert.ok(ROTATION.every((o) => o.group !== "Festivals"));
console.log("buddy outfit checks passed");
