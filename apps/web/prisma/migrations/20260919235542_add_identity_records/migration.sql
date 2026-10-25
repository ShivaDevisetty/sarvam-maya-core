-- AlterEnum
ALTER TYPE "ModuleName" ADD VALUE 'IDENTITY';

-- CreateTable
CREATE TABLE "identity_records" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "identityType" TEXT NOT NULL,
    "isCustomType" BOOLEAN NOT NULL DEFAULT false,
    "idNumber" TEXT,
    "issueDate" TIMESTAMP(3),
    "expiryDate" TIMESTAMP(3),
    "noExpiry" BOOLEAN NOT NULL DEFAULT false,
    "notes" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "identity_records_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "identity_records_userId_idx" ON "identity_records"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "identity_records_userId_identityType_key" ON "identity_records"("userId", "identityType");

-- AddForeignKey
ALTER TABLE "identity_records" ADD CONSTRAINT "identity_records_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
