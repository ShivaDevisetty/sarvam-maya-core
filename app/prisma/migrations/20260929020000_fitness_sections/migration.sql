-- CreateTable
CREATE TABLE "workouts" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "type" TEXT NOT NULL,
    "durationMin" INTEGER NOT NULL,
    "intensity" TEXT NOT NULL DEFAULT 'moderate',
    "caloriesBurned" INTEGER,
    "distanceKm" DOUBLE PRECISION,
    "avgHeartRate" INTEGER,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "workouts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "body_measurements" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "weightKg" DOUBLE PRECISION,
    "bodyFatPct" DOUBLE PRECISION,
    "waistCm" DOUBLE PRECISION,
    "chestCm" DOUBLE PRECISION,
    "hipsCm" DOUBLE PRECISION,
    "armsCm" DOUBLE PRECISION,
    "thighsCm" DOUBLE PRECISION,
    "restingHeartRate" INTEGER,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "body_measurements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "daily_logs" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "caloriesIn" INTEGER,
    "proteinG" INTEGER,
    "carbsG" INTEGER,
    "fatG" INTEGER,
    "waterLiters" DOUBLE PRECISION,
    "sleepHours" DOUBLE PRECISION,
    "steps" INTEGER,
    "energy" TEXT,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "daily_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fitness_goals" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "metric" TEXT NOT NULL,
    "targetValue" DOUBLE PRECISION NOT NULL,
    "startValue" DOUBLE PRECISION,
    "deadline" DATE,
    "status" TEXT NOT NULL DEFAULT 'active',
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "fitness_goals_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "health_documents" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "docType" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "docDate" TIMESTAMP(3),
    "ownerRef" TEXT,
    "fileName" TEXT NOT NULL,
    "providerPath" TEXT NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "mimeType" TEXT NOT NULL,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "health_documents_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "workouts_userId_date_idx" ON "workouts"("userId", "date");

-- CreateIndex
CREATE INDEX "body_measurements_userId_date_idx" ON "body_measurements"("userId", "date");

-- CreateIndex
CREATE UNIQUE INDEX "daily_logs_userId_date_key" ON "daily_logs"("userId", "date");

-- CreateIndex
CREATE INDEX "fitness_goals_userId_status_idx" ON "fitness_goals"("userId", "status");

-- CreateIndex
CREATE INDEX "health_documents_userId_ownerRef_idx" ON "health_documents"("userId", "ownerRef");

-- AddForeignKey
ALTER TABLE "workouts" ADD CONSTRAINT "workouts_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "body_measurements" ADD CONSTRAINT "body_measurements_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "daily_logs" ADD CONSTRAINT "daily_logs_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fitness_goals" ADD CONSTRAINT "fitness_goals_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "health_documents" ADD CONSTRAINT "health_documents_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Copy the old combined log into the new tables (nothing is deleted; fitness_entries stays until reviewed).
INSERT INTO "workouts" ("id", "userId", "date", "type", "durationMin", "notes", "createdAt", "updatedAt")
SELECT gen_random_uuid()::text, "userId", "date"::date,
  CASE lower(coalesce("workoutType", 'other')) WHEN 'full body' THEN 'full_body' WHEN 'push' THEN 'push' WHEN 'pull' THEN 'pull' WHEN 'legs' THEN 'legs'
    WHEN 'upper' THEN 'upper' WHEN 'lower' THEN 'lower' WHEN 'cardio' THEN 'cardio' ELSE 'other' END,
  60, "notes", "createdAt", CURRENT_TIMESTAMP
FROM "fitness_entries" WHERE "workoutDone" = true;

INSERT INTO "body_measurements" ("id", "userId", "date", "weightKg", "bodyFatPct", "createdAt", "updatedAt")
SELECT gen_random_uuid()::text, "userId", "date"::date, "weightKg", "bodyFatPct", "createdAt", CURRENT_TIMESTAMP
FROM "fitness_entries" WHERE "weightKg" IS NOT NULL OR "bodyFatPct" IS NOT NULL;

INSERT INTO "daily_logs" ("id", "userId", "date", "caloriesIn", "proteinG", "waterLiters", "sleepHours", "createdAt", "updatedAt")
SELECT DISTINCT ON ("userId", "date"::date) gen_random_uuid()::text, "userId", "date"::date, "caloriesIn", "proteinG", "waterLiters", "sleepHours", "createdAt", CURRENT_TIMESTAMP
FROM "fitness_entries" WHERE "caloriesIn" IS NOT NULL OR "proteinG" IS NOT NULL OR "waterLiters" IS NOT NULL OR "sleepHours" IS NOT NULL
ORDER BY "userId", "date"::date, "createdAt" DESC;
