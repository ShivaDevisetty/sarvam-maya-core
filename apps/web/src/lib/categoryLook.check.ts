// npm run check:categorylook: category picture shapes and packs (lib/categoryLook.ts).
import assert from "node:assert/strict";
import { CATEGORY_PACKS, CATEGORY_SHAPES, categoryPictureUrl, coverage, selectablePacks, toCategoryLook, type CategoryPack } from "./categoryLook";

assert.deepEqual([...CATEGORY_SHAPES], ["none", "circle", "square", "rounded", "squircle", "hexagon"], "exactly six shapes");

// Nothing is installed yet, so nothing can be chosen and every picture is the app's own.
assert.equal(selectablePacks().length, 0);
assert.ok(CATEGORY_PACKS.every((p) => p.status !== "installed" || Object.keys(p.files).length > 0), "an installed pack has files");
assert.equal(categoryPictureUrl("groceries", "flaticon-grocery"), "/category-icons/groceries.png");
assert.equal(categoryPictureUrl("atm-machine(1)"), "/category-icons/atm-machine(1).png");

// Saved values: unknown shapes and packs that can't be chosen fall back to the default.
assert.deepEqual(toCategoryLook({ shape: "hexagon" }), { pack: null, shape: "hexagon" });
assert.deepEqual(toCategoryLook({ shape: "star", pack: "flaticon-grocery" }), { pack: null, shape: null });
assert.deepEqual(toCategoryLook(null), { pack: null, shape: null });
assert.deepEqual(toCategoryLook(["circle"]), { pack: null, shape: null });

// With an installed pack: its file where it has one, the app's own picture where it doesn't.
const installed: CategoryPack = { ...CATEGORY_PACKS[0], id: "test-pack", status: "installed", files: { groceries: "cart.svg" } };
const packs = [installed];
assert.deepEqual(toCategoryLook({ pack: "test-pack", shape: "circle" }, packs), { pack: "test-pack", shape: "circle" });
assert.equal(categoryPictureUrl("groceries", "test-pack", packs), "/category-packs/test-pack/cart.svg");
assert.equal(categoryPictureUrl("bank", "test-pack", packs), "/category-icons/bank.png");
assert.equal(coverage(installed, ["groceries", "bank"]), 50);
assert.equal(coverage(installed, []), 0);

console.log("categorylook: all checks pass");
