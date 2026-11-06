-- Workouts, the daily log and the old diet plan haven't been shown since 2026-10-03; Fitness now keeps weigh-ins, body
-- scans, documents, diet periods and notes. Any rows left in the four tables are copied first, one JSON row each,
-- into legacy_fitness_archive (outside the Prisma schema), so nothing is lost; with nothing to keep, that table goes too.

CREATE TABLE "legacy_fitness_archive" (
    "source" TEXT NOT NULL,
    "row" JSONB NOT NULL,
    "archivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
INSERT INTO "legacy_fitness_archive" ("source", "row") SELECT 'workouts', to_jsonb(t) FROM "workouts" t;
INSERT INTO "legacy_fitness_archive" ("source", "row") SELECT 'daily_logs', to_jsonb(t) FROM "daily_logs" t;
INSERT INTO "legacy_fitness_archive" ("source", "row") SELECT 'diet_plans', to_jsonb(t) FROM "diet_plans" t;
INSERT INTO "legacy_fitness_archive" ("source", "row") SELECT 'diet_meals', to_jsonb(t) FROM "diet_meals" t;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM "legacy_fitness_archive") THEN DROP TABLE "legacy_fitness_archive"; END IF;
END $$;

-- DropForeignKey
ALTER TABLE "workouts" DROP CONSTRAINT "workouts_userId_fkey";

-- DropForeignKey
ALTER TABLE "daily_logs" DROP CONSTRAINT "daily_logs_userId_fkey";

-- DropForeignKey
ALTER TABLE "diet_plans" DROP CONSTRAINT "diet_plans_userId_fkey";

-- DropForeignKey
ALTER TABLE "diet_meals" DROP CONSTRAINT "diet_meals_planId_fkey";

-- DropTable
DROP TABLE "workouts";

-- DropTable
DROP TABLE "daily_logs";

-- DropTable
DROP TABLE "diet_plans";

-- DropTable
DROP TABLE "diet_meals";
