-- CreateTable
CREATE TABLE "dexa_scans" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "scanDate" TIMESTAMP(3) NOT NULL,
    "facility" TEXT,
    "scannerModel" TEXT,
    "heightCm" DOUBLE PRECISION,
    "weightKg" DOUBLE PRECISION,
    "bodyFatPct" DOUBLE PRECISION,
    "totalMassKg" DOUBLE PRECISION,
    "fatMassKg" DOUBLE PRECISION,
    "leanMassKg" DOUBLE PRECISION,
    "boneMineralContentKg" DOUBLE PRECISION,
    "boneMineralDensity" DOUBLE PRECISION,
    "tScore" DOUBLE PRECISION,
    "zScore" DOUBLE PRECISION,
    "visceralFatMassKg" DOUBLE PRECISION,
    "visceralFatAreaCm2" DOUBLE PRECISION,
    "androidFatPct" DOUBLE PRECISION,
    "gynoidFatPct" DOUBLE PRECISION,
    "agRatio" DOUBLE PRECISION,
    "fatMassIndex" DOUBLE PRECISION,
    "fatFreeMassIndex" DOUBLE PRECISION,
    "appendicularLeanMassIndex" DOUBLE PRECISION,
    "restingMetabolicRateKcal" INTEGER,
    "trunkFatPct" DOUBLE PRECISION,
    "armsFatPct" DOUBLE PRECISION,
    "legsFatPct" DOUBLE PRECISION,
    "trunkLeanKg" DOUBLE PRECISION,
    "armsLeanKg" DOUBLE PRECISION,
    "legsLeanKg" DOUBLE PRECISION,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "dexa_scans_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "diet_plans" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "kcal" INTEGER NOT NULL,
    "proteinG" INTEGER NOT NULL,
    "carbsG" INTEGER NOT NULL,
    "fatG" INTEGER NOT NULL,
    "fiber" TEXT,
    "water" TEXT,
    "restDayNote" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "diet_plans_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "diet_meals" (
    "id" TEXT NOT NULL,
    "planId" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL,
    "time" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "kcal" INTEGER,
    "proteinG" INTEGER,
    "carbsG" INTEGER,
    "fatG" INTEGER,
    "items" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "supplements" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "notes" TEXT,
    "skipOnRestDays" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "diet_meals_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "dexa_scans_userId_scanDate_idx" ON "dexa_scans"("userId", "scanDate");

-- CreateIndex
CREATE UNIQUE INDEX "diet_plans_userId_key" ON "diet_plans"("userId");

-- CreateIndex
CREATE INDEX "diet_meals_planId_sortOrder_idx" ON "diet_meals"("planId", "sortOrder");

-- AddForeignKey
ALTER TABLE "dexa_scans" ADD CONSTRAINT "dexa_scans_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "diet_plans" ADD CONSTRAINT "diet_plans_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "diet_meals" ADD CONSTRAINT "diet_meals_planId_fkey" FOREIGN KEY ("planId") REFERENCES "diet_plans"("id") ON DELETE CASCADE ON UPDATE CASCADE;
