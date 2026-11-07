// npm run check:migrations (in apps/web): the migration gate flags what can lose data and nothing else, on made-up SQL
// and on this repo's own past migrations.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { destructiveStatements } from "./check-migrations.mjs";

const labels = (sql) => destructiveStatements(sql).map((f) => f.label);

assert.deepEqual(labels(`DELETE FROM "expense_transactions" WHERE 'sample' = ANY("tags");`), ["DELETE"]);
assert.deepEqual(labels(`delete from t using a where t.id = a.id;`), ["DELETE"], "any case");
assert.deepEqual(labels(`TRUNCATE "login_attempts";`), ["TRUNCATE"]);
assert.deepEqual(labels(`DROP TABLE "body_measurements";`), ["DROP TABLE"]);
assert.deepEqual(labels(`ALTER TABLE "users" DROP COLUMN "driveConfigEnc";`), ["DROP COLUMN"]);
assert.deepEqual(labels(`ALTER TABLE "users" DROP "oldField";`), ["DROP COLUMN"], "the COLUMN keyword is optional in Postgres");
assert.deepEqual(labels(`ALTER TABLE "a" ADD COLUMN "x" TEXT, DROP COLUMN "y";`), ["DROP COLUMN"], "inside a multi-part ALTER");

// Routine statements that lose no data pass.
assert.deepEqual(labels(`ALTER TABLE "users" ALTER COLUMN "role" DROP DEFAULT;`), []);
assert.deepEqual(labels(`ALTER TABLE "users" ALTER COLUMN "name" DROP NOT NULL;`), []);
assert.deepEqual(labels(`ALTER TABLE "files" DROP CONSTRAINT "files_userId_fkey";`), []);
assert.deepEqual(labels(`DROP INDEX "life_milestones_userId_category_idx";`), []);
assert.deepEqual(labels(`CREATE TABLE "x" ("id" TEXT NOT NULL); INSERT INTO "x" VALUES ('1');`), []);
assert.deepEqual(labels(`-- one-time clean-up: DELETE old rows\n/* DROP TABLE x */\nUPDATE "t" SET "a" = 1;`), [], "comments don't count");

// This repo's own migrations: the purges and the Fitness drop are flagged; the journey seed (an INSERT) isn't.
const migration = (name) => readFileSync(new URL(`../apps/web/prisma/migrations/${name}/migration.sql`, import.meta.url), "utf8");
assert.ok(labels(migration("20261107000100_purge_sample_transactions")).includes("DELETE"));
assert.ok(labels(migration("20261108000000_purge_seed_transactions")).includes("DELETE"));
assert.ok(labels(migration("20261107000000_drop_legacy_fitness")).some((l) => l === "DROP TABLE"));
assert.deepEqual(labels(migration("20261110000000_seed_admin_journey")), []);
assert.deepEqual(labels(migration("20261109000000_add_life_journey_module")), []);

console.log("migration gate checks passed");
