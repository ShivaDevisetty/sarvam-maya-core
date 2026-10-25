-- CreateTable
CREATE TABLE "vault_view_secrets" (
    "userId" TEXT NOT NULL,
    "viewPwHash" TEXT,
    "failedAttempts" INTEGER NOT NULL DEFAULT 0,
    "lockedUntil" TIMESTAMP(3),
    "masterFailedAttempts" INTEGER NOT NULL DEFAULT 0,
    "masterLockedUntil" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "vault_view_secrets_pkey" PRIMARY KEY ("userId")
);

-- CreateTable
CREATE TABLE "vault_activity" (
    "id" TEXT NOT NULL,
    "itemId" TEXT,
    "userId" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "reason" TEXT,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "vault_activity_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "vault_checkout" (
    "itemId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "checkedOutAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "vault_checkout_pkey" PRIMARY KEY ("itemId")
);

-- CreateTable
CREATE TABLE "vault_meta" (
    "itemId" TEXT NOT NULL,
    "verifiedAt" TIMESTAMP(3),
    "verifiedBy" TEXT,
    "lastChangedBy" TEXT,
    "lastChangedAt" TIMESTAMP(3),

    CONSTRAINT "vault_meta_pkey" PRIMARY KEY ("itemId")
);

-- CreateTable
CREATE TABLE "vault_files" (
    "shortcutFileId" TEXT NOT NULL,
    "itemId" TEXT NOT NULL,
    "attachmentId" TEXT NOT NULL,

    CONSTRAINT "vault_files_pkey" PRIMARY KEY ("shortcutFileId")
);

-- CreateIndex
CREATE INDEX "vault_activity_itemId_createdAt_idx" ON "vault_activity"("itemId", "createdAt");

-- CreateIndex
CREATE INDEX "vault_activity_createdAt_idx" ON "vault_activity"("createdAt");

-- CreateIndex
CREATE INDEX "vault_files_itemId_idx" ON "vault_files"("itemId");

-- AddForeignKey
ALTER TABLE "vault_view_secrets" ADD CONSTRAINT "vault_view_secrets_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vault_activity" ADD CONSTRAINT "vault_activity_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vault_checkout" ADD CONSTRAINT "vault_checkout_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

