-- CreateTable
CREATE TABLE "diet_phases" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "kcalPerDay" INTEGER NOT NULL,
    "startDate" DATE NOT NULL,
    "endDate" DATE,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "diet_phases_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fitness_notes" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "text" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "fitness_notes_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "diet_phases_userId_startDate_idx" ON "diet_phases"("userId", "startDate");

-- CreateIndex
CREATE INDEX "fitness_notes_userId_date_idx" ON "fitness_notes"("userId", "date");

-- AddForeignKey
ALTER TABLE "diet_phases" ADD CONSTRAINT "diet_phases_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fitness_notes" ADD CONSTRAINT "fitness_notes_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

