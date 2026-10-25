-- DropForeignKey
ALTER TABLE "fitness_entries" DROP CONSTRAINT "fitness_entries_userId_fkey";

-- DropForeignKey
ALTER TABLE "deadlines" DROP CONSTRAINT "deadlines_userId_fkey";

-- DropForeignKey
ALTER TABLE "visa_records" DROP CONSTRAINT "visa_records_userId_fkey";

-- DropForeignKey
ALTER TABLE "habits" DROP CONSTRAINT "habits_userId_fkey";

-- DropForeignKey
ALTER TABLE "habit_logs" DROP CONSTRAINT "habit_logs_habitId_fkey";

-- DropForeignKey
ALTER TABLE "habit_logs" DROP CONSTRAINT "habit_logs_userId_fkey";

-- DropForeignKey
ALTER TABLE "family_events" DROP CONSTRAINT "family_events_userId_fkey";

-- DropTable
DROP TABLE "fitness_entries";

-- DropTable
DROP TABLE "deadlines";

-- DropTable
DROP TABLE "visa_records";

-- DropTable
DROP TABLE "habits";

-- DropTable
DROP TABLE "habit_logs";

-- DropTable
DROP TABLE "family_events";

