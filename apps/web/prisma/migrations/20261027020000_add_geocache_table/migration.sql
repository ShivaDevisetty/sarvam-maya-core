-- CreateTable: geocache (if not exists)
CREATE TABLE IF NOT EXISTS "geocache" (
    "id" TEXT NOT NULL,
    "query" TEXT,
    "displayName" TEXT NOT NULL,
    "latitude" DOUBLE PRECISION,
    "longitude" DOUBLE PRECISION,
    "country" TEXT,
    "latRounded" DOUBLE PRECISION,
    "lngRounded" DOUBLE PRECISION,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "geocache_pkey" PRIMARY KEY ("id")
);

-- AlterTable: ensure all fields exist if table was already created
ALTER TABLE "geocache"
    ADD COLUMN IF NOT EXISTS "query" TEXT,
    ADD COLUMN IF NOT EXISTS "latitude" DOUBLE PRECISION,
    ADD COLUMN IF NOT EXISTS "longitude" DOUBLE PRECISION,
    ADD COLUMN IF NOT EXISTS "country" TEXT;

ALTER TABLE "geocache" ALTER COLUMN "latRounded" DROP NOT NULL;
ALTER TABLE "geocache" ALTER COLUMN "lngRounded" DROP NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "geocache_query_key" ON "geocache"("query");
CREATE INDEX IF NOT EXISTS "geocache_latRounded_lngRounded_idx" ON "geocache"("latRounded", "lngRounded");
