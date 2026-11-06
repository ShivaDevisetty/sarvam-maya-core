-- My Journey (Plan): life milestones, asset goals and future horizons, one table, scoped to each account.
-- CreateTable
CREATE TABLE "life_milestones" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "subCategory" TEXT,
    "year" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'COMPLETED',
    "institutionOrOrg" TEXT,
    "location" TEXT,
    "description" TEXT NOT NULL,
    "metrics" JSONB,
    "skillsOrTags" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "driveFileId" TEXT,
    "driveFileName" TEXT,
    "realmCoordinates" JSONB,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "life_milestones_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "life_milestones_userId_category_idx" ON "life_milestones"("userId", "category");

-- AddForeignKey
ALTER TABLE "life_milestones" ADD CONSTRAINT "life_milestones_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "life_milestones" ADD CONSTRAINT "life_milestones_driveFileId_fkey" FOREIGN KEY ("driveFileId") REFERENCES "files"("id") ON DELETE SET NULL ON UPDATE CASCADE;
