-- AlterTable
ALTER TABLE "trips" ADD COLUMN     "country" TEXT,
ADD COLUMN     "destination" TEXT NOT NULL,
ADD COLUMN     "geocodedFor" TEXT,
ADD COLUMN     "lat" DOUBLE PRECISION,
ADD COLUMN     "lng" DOUBLE PRECISION;

-- CreateIndex
CREATE INDEX "trips_userId_startDate_idx" ON "trips"("userId", "startDate");

