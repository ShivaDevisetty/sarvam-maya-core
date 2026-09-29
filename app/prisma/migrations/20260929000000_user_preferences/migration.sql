-- One per-user preferences store instead of one column per feature. Existing chart styles move under
-- "chartStyles" unchanged; the Dashboard's settings go under "dashboard".
ALTER TABLE "users" RENAME COLUMN "chartStyles" TO "preferences";
UPDATE "users" SET "preferences" = jsonb_build_object('chartStyles', "preferences");
