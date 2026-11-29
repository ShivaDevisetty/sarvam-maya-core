-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "ExpenseCurrency" ADD VALUE 'CAD';
ALTER TYPE "ExpenseCurrency" ADD VALUE 'GBP';
ALTER TYPE "ExpenseCurrency" ADD VALUE 'AUD';
ALTER TYPE "ExpenseCurrency" ADD VALUE 'MXN';

-- AlterTable
ALTER TABLE "expense_transactions" ADD COLUMN     "clientKey" TEXT,
ADD COLUMN     "paymentApp" TEXT,
ADD COLUMN     "paymentMethod" TEXT,
ADD COLUMN     "paymentRefEnc" TEXT;

-- CreateTable
CREATE TABLE "account_reconciliations" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "periodEnd" DATE NOT NULL,
    "statementBalance" DECIMAL(14,2) NOT NULL,
    "appBalance" DECIMAL(14,2) NOT NULL,
    "confirmedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "account_reconciliations_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "account_reconciliations_userId_accountId_idx" ON "account_reconciliations"("userId", "accountId");

-- CreateIndex
CREATE UNIQUE INDEX "account_reconciliations_accountId_periodEnd_key" ON "account_reconciliations"("accountId", "periodEnd");

-- CreateIndex
CREATE UNIQUE INDEX "expense_transactions_userId_clientKey_key" ON "expense_transactions"("userId", "clientKey");

-- AddForeignKey
ALTER TABLE "account_reconciliations" ADD CONSTRAINT "account_reconciliations_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "account_reconciliations" ADD CONSTRAINT "account_reconciliations_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "expense_accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

