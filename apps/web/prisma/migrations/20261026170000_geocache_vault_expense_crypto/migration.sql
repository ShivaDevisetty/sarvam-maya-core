-- AlterTable
ALTER TABLE "expense_transactions" ADD COLUMN     "amountEncrypted" TEXT,
ADD COLUMN     "amountIv" TEXT,
ADD COLUMN     "amountTag" TEXT,
ADD COLUMN     "lat" DOUBLE PRECISION,
ADD COLUMN     "lng" DOUBLE PRECISION,
ADD COLUMN     "merchantBlind" TEXT,
ADD COLUMN     "merchantEnc" TEXT,
ADD COLUMN     "receiptUrl" TEXT;

-- CreateTable
CREATE TABLE "geocache" (
    "id" TEXT NOT NULL,
    "latRounded" DOUBLE PRECISION NOT NULL,
    "lngRounded" DOUBLE PRECISION NOT NULL,
    "displayName" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "geocache_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "vault_items" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "titleEnc" TEXT NOT NULL,
    "titleIv" TEXT NOT NULL,
    "secretEnc" TEXT NOT NULL,
    "secretIv" TEXT NOT NULL,
    "category" TEXT NOT NULL DEFAULT 'Other',
    "collection" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "vault_items_pkey" PRIMARY KEY ("id")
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
CREATE TABLE "vault_meta" (
    "itemId" TEXT NOT NULL,
    "lastChangedBy" TEXT,
    "lastChangedAt" TIMESTAMP(3),

    CONSTRAINT "vault_meta_pkey" PRIMARY KEY ("itemId")
);

-- CreateTable
CREATE TABLE "vault_view_secrets" (
    "userId" TEXT NOT NULL,
    "viewPwHash" TEXT,
    "masterPwHash" TEXT,
    "failedAttempts" INTEGER NOT NULL DEFAULT 0,
    "lockedUntil" TIMESTAMP(3),
    "masterFailedAttempts" INTEGER NOT NULL DEFAULT 0,
    "masterLockedUntil" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "vault_view_secrets_pkey" PRIMARY KEY ("userId")
);

-- CreateIndex
CREATE INDEX "geocache_latRounded_lngRounded_idx" ON "geocache"("latRounded", "lngRounded");

-- CreateIndex
CREATE INDEX "vault_items_userId_idx" ON "vault_items"("userId");

-- CreateIndex
CREATE INDEX "vault_activity_itemId_createdAt_idx" ON "vault_activity"("itemId", "createdAt");

-- CreateIndex
CREATE INDEX "vault_activity_createdAt_idx" ON "vault_activity"("createdAt");

-- CreateIndex
CREATE INDEX "expense_transactions_userId_merchantBlind_idx" ON "expense_transactions"("userId", "merchantBlind");

-- AddForeignKey
ALTER TABLE "vault_items" ADD CONSTRAINT "vault_items_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vault_activity" ADD CONSTRAINT "vault_activity_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vault_view_secrets" ADD CONSTRAINT "vault_view_secrets_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

