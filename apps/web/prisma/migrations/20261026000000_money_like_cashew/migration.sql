-- AlterTable: Drop legacy account constraints on expense_transactions
ALTER TABLE "expense_transactions" DROP CONSTRAINT IF EXISTS "expense_transactions_accountId_fkey";
ALTER TABLE "expense_transactions" DROP CONSTRAINT IF EXISTS "expense_transactions_toAccountId_fkey";
DROP INDEX IF EXISTS "expense_transactions_userId_accountId_idx";

ALTER TABLE "expense_transactions" DROP COLUMN IF EXISTS "accountId";
ALTER TABLE "expense_transactions" DROP COLUMN IF EXISTS "toAccountId";

-- Convert currency from enum to TEXT for all global currencies
ALTER TABLE "expense_transactions" ALTER COLUMN "currency" TYPE TEXT USING "currency"::TEXT;

-- Add Net Worth account linkages
ALTER TABLE "expense_transactions" ADD COLUMN "accountRef" TEXT;
ALTER TABLE "expense_transactions" ADD COLUMN "toAccountRef" TEXT;
ALTER TABLE "expense_transactions" ADD COLUMN "bankAccountId" TEXT;
ALTER TABLE "expense_transactions" ADD COLUMN "creditCardId" TEXT;
ALTER TABLE "expense_transactions" ADD COLUMN "cashHoldingId" TEXT;

CREATE INDEX "expense_transactions_userId_bankAccountId_idx" ON "expense_transactions"("userId", "bankAccountId");
CREATE INDEX "expense_transactions_userId_creditCardId_idx" ON "expense_transactions"("userId", "creditCardId");
CREATE INDEX "expense_transactions_userId_cashHoldingId_idx" ON "expense_transactions"("userId", "cashHoldingId");

ALTER TABLE "expense_transactions" ADD CONSTRAINT "expense_transactions_bankAccountId_fkey" FOREIGN KEY ("bankAccountId") REFERENCES "bank_accounts"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "expense_transactions" ADD CONSTRAINT "expense_transactions_creditCardId_fkey" FOREIGN KEY ("creditCardId") REFERENCES "credit_cards"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "expense_transactions" ADD CONSTRAINT "expense_transactions_cashHoldingId_fkey" FOREIGN KEY ("cashHoldingId") REFERENCES "cash_holdings"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Drop legacy tables
DROP TABLE IF EXISTS "transactions" CASCADE;
DROP TABLE IF EXISTS "cashflow_payments" CASCADE;
DROP TABLE IF EXISTS "cashflow_entries" CASCADE;
DROP TABLE IF EXISTS "expense_budgets" CASCADE;
DROP TABLE IF EXISTS "expense_accounts" CASCADE;

DROP TYPE IF EXISTS "CashflowDirection";
DROP TYPE IF EXISTS "ExpenseCurrency";
DROP TYPE IF EXISTS "AccountKind";

-- CreateTable budgets
CREATE TABLE "budgets" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "currency" TEXT NOT NULL,
    "period" TEXT NOT NULL DEFAULT 'monthly',
    "startDate" DATE,
    "endDate" DATE,
    "categoryIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "isIncome" BOOLEAN NOT NULL DEFAULT false,
    "pinned" BOOLEAN NOT NULL DEFAULT false,
    "colour" TEXT NOT NULL DEFAULT '#5b6b7f',
    "reoccur" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "budgets_pkey" PRIMARY KEY ("id")
);

-- CreateTable goals
CREATE TABLE "goals" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "targetAmount" DECIMAL(14,2) NOT NULL,
    "currentBalance" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "currency" TEXT NOT NULL,
    "targetDate" DATE,
    "colour" TEXT NOT NULL DEFAULT '#5b6b7f',
    "icon" TEXT NOT NULL DEFAULT 'piggy-bank',
    "pinned" BOOLEAN NOT NULL DEFAULT false,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "goals_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "budgets_userId_idx" ON "budgets"("userId");
CREATE INDEX "goals_userId_idx" ON "goals"("userId");

ALTER TABLE "budgets" ADD CONSTRAINT "budgets_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "goals" ADD CONSTRAINT "goals_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
