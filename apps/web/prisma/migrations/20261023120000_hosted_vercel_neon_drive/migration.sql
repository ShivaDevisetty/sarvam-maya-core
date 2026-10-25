-- DropForeignKey
ALTER TABLE "files" DROP CONSTRAINT "files_backendId_fkey";

-- DropForeignKey
ALTER TABLE "vault_view_secrets" DROP CONSTRAINT "vault_view_secrets_userId_fkey";

-- DropForeignKey
ALTER TABLE "vault_activity" DROP CONSTRAINT "vault_activity_userId_fkey";

-- AlterTable
ALTER TABLE "files" DROP COLUMN "backendId",
DROP COLUMN "thumbPath";

-- AlterTable
ALTER TABLE "storage_settings" DROP COLUMN "backupRetention",
DROP COLUMN "backupSchedule",
DROP COLUMN "backupTime",
DROP COLUMN "backupWeekday",
DROP COLUMN "cloudBackendId",
DROP COLUMN "compressImages",
DROP COLUMN "defaultBackends",
DROP COLUMN "vaultExportBackendId",
DROP COLUMN "vaultExportEmail",
ADD COLUMN     "driveConfigEnc" TEXT;

-- DropTable
DROP TABLE "jobs";

-- DropTable
DROP TABLE "vault_view_secrets";

-- DropTable
DROP TABLE "vault_activity";

-- DropTable
DROP TABLE "vault_meta";

-- DropTable
DROP TABLE "vault_files";

-- DropTable
DROP TABLE "storage_backends";

-- DropTable
DROP TABLE "backup_runs";

-- CreateTable
CREATE TABLE "login_attempts" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "ip" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "login_attempts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "file_thumbs" (
    "fileId" TEXT NOT NULL,
    "jpeg" BYTEA NOT NULL,

    CONSTRAINT "file_thumbs_pkey" PRIMARY KEY ("fileId")
);

-- CreateIndex
CREATE INDEX "login_attempts_email_createdAt_idx" ON "login_attempts"("email", "createdAt");

-- CreateIndex
CREATE INDEX "login_attempts_ip_createdAt_idx" ON "login_attempts"("ip", "createdAt");

-- AddForeignKey
ALTER TABLE "file_thumbs" ADD CONSTRAINT "file_thumbs_fileId_fkey" FOREIGN KEY ("fileId") REFERENCES "files"("id") ON DELETE CASCADE ON UPDATE CASCADE;

