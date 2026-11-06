-- Each account connects its own Google Drive (ADR 0011). The app-wide connection in storage_settings moves to the
-- admin's own row first, so a Drive the admin already connected keeps working; then the old column goes.

-- CreateTable
CREATE TABLE "storage_connections" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "provider" TEXT NOT NULL DEFAULT 'google_drive',
    "configEnc" TEXT NOT NULL,
    "email" TEXT,
    "connectedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "storage_connections_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "storage_connections_userId_key" ON "storage_connections"("userId");

-- AddForeignKey
ALTER TABLE "storage_connections" ADD CONSTRAINT "storage_connections_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Keep the admin's existing connection (the email is inside the encrypted value and is read from there)
INSERT INTO "storage_connections" ("id", "userId", "provider", "configEnc", "connectedAt", "updatedAt")
SELECT 'sc_' || admin."id", admin."id", 'google_drive', s."driveConfigEnc", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "storage_settings" s
CROSS JOIN LATERAL (SELECT "id" FROM "users" WHERE "role" = 'ADMIN' ORDER BY "createdAt" LIMIT 1) admin
WHERE s."id" = 1 AND s."driveConfigEnc" IS NOT NULL;

-- AlterTable
ALTER TABLE "storage_settings" DROP COLUMN "driveConfigEnc";
