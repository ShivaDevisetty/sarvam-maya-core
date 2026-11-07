// npm run check:branches (in apps/web): pruning restore points never touches anything but older branches of the same
// prefix: never production, dev, a protected branch or Neon's restore backups.
import assert from "node:assert/strict";
import { toPrune } from "./neon-backup-branch.mjs";

const b = (name, day, extra = {}) => ({ id: `br-${name}`, name, created_at: `2026-11-${String(day).padStart(2, "0")}T00:00:00Z`, ...extra });
const branches = [
  b("production", 1, { default: true }), b("dev", 2), b("production_old_2026-11-03T00:00:00Z", 3),
  ...[4, 5, 6, 7, 8, 9, 10].map((d) => b(`prod-pre-migrate-${d}`, d)),
  b("prod-pre-migrate-protected", 3, { protected: true }), b("prod-pre-rotate-1", 1),
];
const names = (list) => list.map((x) => x.name);

assert.deepEqual(names(toPrune(branches, "prod-pre-migrate-", 5)), ["prod-pre-migrate-5", "prod-pre-migrate-4"], "only the two oldest of seven go");
assert.deepEqual(names(toPrune(branches, "prod-pre-migrate-", 10)), [], "nothing goes while there are no more than keep");
for (const kept of ["production", "dev", "production_old_2026-11-03T00:00:00Z", "prod-pre-migrate-protected", "prod-pre-rotate-1"]) {
  assert.ok(!names(toPrune(branches, "prod-pre-migrate-", 0)).includes(kept), `${kept} is never pruned by the migrate prefix`);
}
assert.ok(!names(toPrune([b("production", 1, { default: true, name: "prod-pre-migrate-x" })], "prod-pre-migrate-", 0)).length, "the default branch is never pruned, whatever its name");
assert.throws(() => toPrune(branches, "prod", 0), /short prefix/, "a short prefix that could match production is refused");
assert.throws(() => toPrune(branches, "", 0), /short prefix/);

console.log("branch checks passed");
