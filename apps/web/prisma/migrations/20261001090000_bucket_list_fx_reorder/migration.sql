-- DropIndex
DROP INDEX "trips_userId_startDate_idx";

-- AlterTable
ALTER TABLE "habits" ADD COLUMN     "position" DOUBLE PRECISION;

-- AlterTable
ALTER TABLE "tasks" ADD COLUMN     "position" DOUBLE PRECISION;

-- AlterTable
ALTER TABLE "trips" ADD COLUMN     "category" TEXT,
ADD COLUMN     "countryCode" TEXT,
ADD COLUMN     "favorite" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "links" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "status" TEXT NOT NULL DEFAULT 'dream',
ALTER COLUMN "startDate" DROP NOT NULL;

-- CreateTable
CREATE TABLE "fx_rates" (
    "base" TEXT NOT NULL,
    "rates" JSONB NOT NULL,
    "asOf" TIMESTAMP(3) NOT NULL,
    "fetchedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "fx_rates_pkey" PRIMARY KEY ("base")
);

-- CreateIndex
CREATE INDEX "trips_userId_status_idx" ON "trips"("userId", "status");


-- Existing dated trips keep their meaning: already over = visited, still ahead = planned.
UPDATE "trips" SET "status" = CASE WHEN COALESCE("endDate", "startDate") < NOW() THEN 'visited' ELSE 'planned' END WHERE "startDate" IS NOT NULL;
