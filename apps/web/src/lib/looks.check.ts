// Item looks: what PUT /api/looks accepts, and the looks shown before one is picked. Run: npm run check:looks
import assert from "node:assert/strict";
import { LOOK_KINDS, defaultLook, isLookKind, parseLook, type LookKind } from "./looks";
import { isCategoryIcon } from "./categoryIcons";

// Valid looks, with the colour normalised and the key trimmed.
assert.deepEqual(parseLook({ kind: "task-list", key: " Groceries ", icon: "groceries", color: "#66bb6a" }), { kind: "task-list", key: "Groceries", icon: "groceries", color: "#66BB6A" });
assert.deepEqual(parseLook({ kind: "trip", key: "ckx1", icon: "emoji:🏝️", color: "#42A5F5" }), { kind: "trip", key: "ckx1", icon: "emoji:🏝️", color: "#42A5F5" });

// Rejected: unknown kinds (including inherited object keys), empty or long keys, bad pictures, bad colours.
for (const body of [
  null, {}, { kind: "toString", key: "x", icon: "groceries", color: "#000000" }, { kind: "planet", key: "x", icon: "groceries", color: "#000000" },
  { kind: "task-list", key: "  ", icon: "groceries", color: "#000000" }, { kind: "task-list", key: "x".repeat(201), icon: "groceries", color: "#000000" },
  { kind: "task-list", key: "x", icon: "not-a-picture", color: "#000000" }, { kind: "task-list", key: "x", icon: "emoji:abc", color: "#000000" },
  { kind: "task-list", key: "x", icon: "groceries", color: "red" }, { kind: "task-list", key: "x", icon: "groceries", color: "#12345" },
]) assert.ok("error" in parseLook(body), `should reject ${JSON.stringify(body)}`);
assert.equal(isLookKind("hasOwnProperty"), false);

// Every kind's default is a real category picture, the same name always gets the same colour, and names suggest pictures.
for (const kind of Object.keys(LOOK_KINDS) as LookKind[]) {
  const look = defaultLook(kind, "zzqx");
  assert.ok(isCategoryIcon(look.icon), `${kind} default ${look.icon} is not a category picture`);
  assert.deepEqual(defaultLook(kind, "Holidays"), defaultLook(kind, "holidays"));
}
assert.equal(defaultLook("task-list", "Groceries").icon, "groceries");

console.log("looks: all checks pass");
