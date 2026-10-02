-- AlterTable
ALTER TABLE "files" ADD COLUMN     "backendId" TEXT,
ADD COLUMN     "deletedAt" TIMESTAMP(3),
ADD COLUMN     "sha256" TEXT,
ADD COLUMN     "thumbPath" TEXT;

-- CreateTable
CREATE TABLE "storage_backends" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "drive" TEXT,
    "configEnc" TEXT,
    "status" TEXT NOT NULL DEFAULT 'untested',
    "statusNote" TEXT,
    "testedAt" TIMESTAMP(3),
    "createdBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "storage_backends_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "storage_settings" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "maxUploadMb" INTEGER NOT NULL DEFAULT 100,
    "allowedTypes" TEXT NOT NULL DEFAULT '',
    "compressImages" BOOLEAN NOT NULL DEFAULT false,
    "thumbnails" BOOLEAN NOT NULL DEFAULT true,
    "defaultBackends" JSONB NOT NULL DEFAULT '{}',
    "backupSchedule" TEXT NOT NULL DEFAULT 'daily',
    "backupTime" TEXT NOT NULL DEFAULT '03:00',
    "backupWeekday" INTEGER NOT NULL DEFAULT 0,
    "backupRetention" INTEGER NOT NULL DEFAULT 7,
    "cloudBackendId" TEXT,
    "trashDays" INTEGER NOT NULL DEFAULT 30,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "storage_settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "backup_runs" (
    "id" TEXT NOT NULL,
    "trigger" TEXT NOT NULL,
    "startedBy" TEXT,
    "status" TEXT NOT NULL DEFAULT 'running',
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finishedAt" TIMESTAMP(3),
    "sizeBytes" BIGINT,
    "totalBytes" BIGINT,
    "snapshots" JSONB,
    "cloud" TEXT,
    "error" TEXT,
    "pruned" BOOLEAN NOT NULL DEFAULT false,
    "jobId" TEXT,

    CONSTRAINT "backup_runs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "backup_runs_startedAt_idx" ON "backup_runs"("startedAt");

-- AddForeignKey
ALTER TABLE "files" ADD CONSTRAINT "files_backendId_fkey" FOREIGN KEY ("backendId") REFERENCES "storage_backends"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

