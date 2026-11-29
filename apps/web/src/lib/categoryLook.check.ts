// npm run check:categorylook: category picture shapes and packs (lib/categoryLook.ts, categoryPacks.json).
import assert from "node:assert/strict";
import { CATEGORY_PACKS, CATEGORY_SHAPES, categoryPictureUrl, coverage, selectablePacks, toCategoryLook, type CategoryPack } from "./categoryLook";
import { CATEGORY_ICONS } from "./categoryIconList";
import PACK_DATA from "./categoryPacks.json";

const names = CATEGORY_ICONS.map(([name]) => name);
assert.deepEqual([...CATEGORY_SHAPES], ["none", "circle", "square", "rounded", "squircle", "hexagon"], "exactly six shapes");

// Classic draws every category; each emoji pack draws only categories in the checked map, and nothing else.
const classic = CATEGORY_PACKS.find((p) => p.id === "classic")!;
assert.equal(coverage(classic, names), 100);
const emojiPacks = CATEGORY_PACKS.filter((p) => p.status === "partial");
assert.ok(emojiPacks.length >= 6, "the open-licence packs are listed");
for (const pack of emojiPacks) {
  for (const name of Object.keys(pack.files)) assert.ok(names.includes(name), `${pack.id}: ${name} is a real category picture`);
  assert.ok(coverage(pack, names) > 0 && coverage(pack, names) < 100, `${pack.id} coverage is partial`);
  assert.ok(pack.licence && pack.attribution && pack.sourceUrl.startsWith("https://"), `${pack.id} records its licence`);
}
assert.ok(Object.keys(PACK_DATA.map).every((name) => names.includes(name)), "the emoji map only names real categories");

// Packs waiting for the owner's download can't be chosen.
const manual = CATEGORY_PACKS.filter((p) => p.status === "manual");
assert.ok(manual.length > 0 && manual.every((p) => !selectablePacks().includes(p)));
assert.deepEqual(toCategoryLook({ pack: manual[0].id }), { pack: null, shape: null });

// Pictures: Classic and the default use the app's own; a pack uses its file, or Classic where it has none.
const mapped = Object.keys(emojiPacks[0].files)[0];
const unmapped = names.find((name) => !emojiPacks[0].files[name])!;
assert.equal(categoryPictureUrl(mapped), `/category-icons/${encodeURIComponent(mapped)}.png`);
assert.equal(categoryPictureUrl(mapped, "classic"), `/category-icons/${encodeURIComponent(mapped)}.png`);
assert.equal(categoryPictureUrl(mapped, emojiPacks[0].id), `/category-packs/${emojiPacks[0].id}/${encodeURIComponent(emojiPacks[0].files[mapped])}`);
assert.equal(categoryPictureUrl(unmapped, emojiPacks[0].id), `/category-icons/${encodeURIComponent(unmapped)}.png`);
assert.equal(categoryPictureUrl("atm-machine(1)"), "/category-icons/atm-machine(1).png");

// Saved values: unknown shapes and packs fall back to the default.
assert.deepEqual(toCategoryLook({ shape: "hexagon", pack: "fluent-3d" }), { pack: "fluent-3d", shape: "hexagon" });
assert.deepEqual(toCategoryLook({ shape: "star", pack: "nope" }), { pack: null, shape: null });
assert.deepEqual(toCategoryLook(null), { pack: null, shape: null });
assert.deepEqual(toCategoryLook(["circle"]), { pack: null, shape: null });

// A hand-made installed pack follows the same rules.
const test: CategoryPack = { ...classic, id: "test-pack", status: "installed", files: { groceries: "cart.svg" } };
assert.equal(categoryPictureUrl("groceries", "test-pack", [test]), "/category-packs/test-pack/cart.svg");
assert.equal(coverage(test, ["groceries", "bank"]), 50);
assert.equal(coverage(test, []), 0);

console.log(`categorylook: all checks pass (${emojiPacks.length} open packs, ${coverage(emojiPacks[0], names)}% of categories each)`);
