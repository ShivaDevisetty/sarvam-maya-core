-- Gate 2 finance tracking. Review and apply only through the approved migration pipeline.
-- Existing Cashflow transactions, accounts and subscriptions remain authoritative. Additive only.
-- Generated with prisma migrate diff from the schema, so index names match it.

-- AlterTable
ALTER TABLE "subscriptions" ADD COLUMN     "cancelBy" DATE,
ADD COLUMN     "cancelUrl" TEXT,
ADD COLUMN     "lastUsedAt" DATE,
ADD COLUMN     "usageNote" TEXT;

-- CreateTable
CREATE TABLE "remittances" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "recipientAlias" TEXT NOT NULL,
    "provider" TEXT,
    "reference" TEXT,
    "sourceCurrency" TEXT NOT NULL,
    "destinationCurrency" TEXT NOT NULL,
    "sourceAmount" DECIMAL(14,2) NOT NULL,
    "destinationAmount" DECIMAL(14,2) NOT NULL,
    "feeAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "effectiveRate" DECIMAL(18,8),
    "status" TEXT NOT NULL DEFAULT 'PLANNED',
    "sentOn" DATE,
    "estimatedOn" DATE,
    "settledOn" DATE,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "remittances_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fx_thresholds" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "baseCurrency" TEXT NOT NULL,
    "quoteCurrency" TEXT NOT NULL,
    "direction" TEXT NOT NULL DEFAULT 'AT_OR_ABOVE',
    "rate" DECIMAL(18,8) NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "fx_thresholds_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "subscription_charges" (
    "id" TEXT NOT NULL,
    "subscriptionId" TEXT NOT NULL,
    "amount" DECIMAL(10,2) NOT NULL,
    "currency" TEXT NOT NULL,
    "chargedOn" DATE NOT NULL,
    "source" TEXT NOT NULL DEFAULT 'MANUAL',
    "confirmed" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "subscription_charges_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "remittances_userId_createdAt_idx" ON "remittances"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "remittances_userId_status_idx" ON "remittances"("userId", "status");

-- CreateIndex
CREATE INDEX "fx_thresholds_userId_enabled_idx" ON "fx_thresholds"("userId", "enabled");

-- CreateIndex
CREATE UNIQUE INDEX "fx_thresholds_userId_baseCurrency_quoteCurrency_direction_r_key" ON "fx_thresholds"("userId", "baseCurrency", "quoteCurrency", "direction", "rate");

-- CreateIndex
CREATE INDEX "subscription_charges_subscriptionId_chargedOn_idx" ON "subscription_charges"("subscriptionId", "chargedOn");

-- CreateIndex
CREATE UNIQUE INDEX "subscription_charges_subscriptionId_chargedOn_amount_key" ON "subscription_charges"("subscriptionId", "chargedOn", "amount");

-- AddForeignKey
ALTER TABLE "remittances" ADD CONSTRAINT "remittances_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fx_thresholds" ADD CONSTRAINT "fx_thresholds_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "subscription_charges" ADD CONSTRAINT "subscription_charges_subscriptionId_fkey" FOREIGN KEY ("subscriptionId") REFERENCES "subscriptions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
