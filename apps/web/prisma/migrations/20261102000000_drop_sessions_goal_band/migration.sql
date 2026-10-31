-- The sessions table: sign-in is a JWT cookie per device (ADR 0010), so nothing has ever written to it.
DROP TABLE IF EXISTS "sessions";

-- AlterTable
ALTER TABLE "fitness_goals" ADD COLUMN     "targetMax" DOUBLE PRECISION;
