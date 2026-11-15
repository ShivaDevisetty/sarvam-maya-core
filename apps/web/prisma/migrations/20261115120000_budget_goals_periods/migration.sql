-- ADR 0019 release 2: savings goals, budgets with periods and several categories, and isSample on Budget's tables.
-- Existing budgets keep their category (copied into _BudgetCategories) and get its name before categoryId is dropped.

-- CreateEnum
CREATE TYPE "BudgetPeriod" AS ENUM ('WEEKLY', 'MONTHLY', 'CUSTOM');

-- AlterTable: Budget's new columns (name filled from the category below, then made required)
ALTER TABLE "expense_budgets" ADD COLUMN     "endDate" DATE,
ADD COLUMN     "isSample" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "name" TEXT,
ADD COLUMN     "period" "BudgetPeriod" NOT NULL DEFAULT 'MONTHLY',
ADD COLUMN     "pinned" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "sortOrder" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "startDate" DATE;

-- CreateTable
CREATE TABLE "_BudgetCategories" (
    "A" TEXT NOT NULL,
    "B" TEXT NOT NULL
);

-- Move each budget's one category into the join table, and name the budget after it.
INSERT INTO "_BudgetCategories" ("A", "B") SELECT "id", "categoryId" FROM "expense_budgets";
UPDATE "expense_budgets" b SET "name" = c."name" FROM "expense_categories" c WHERE c."id" = b."categoryId";
UPDATE "expense_budgets" SET "name" = 'Budget' WHERE "name" IS NULL;
ALTER TABLE "expense_budgets" ALTER COLUMN "name" SET NOT NULL;

-- DropForeignKey
ALTER TABLE "expense_budgets" DROP CONSTRAINT "expense_budgets_categoryId_fkey";

-- DropIndex
DROP INDEX "expense_budgets_userId_categoryId_currency_key";

-- AlterTable
ALTER TABLE "expense_budgets" DROP COLUMN "categoryId";

-- AlterTable
ALTER TABLE "expense_accounts" ADD COLUMN     "isSample" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "expense_categories" ADD COLUMN     "isSample" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "expense_transactions" ADD COLUMN     "isSample" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "loans" ADD COLUMN     "isSample" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "cashflow_entries" ADD COLUMN     "isSample" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "subscriptions" ADD COLUMN     "isSample" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "bills" ADD COLUMN     "isSample" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "savings_goals" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "targetAmount" DECIMAL(14,2) NOT NULL,
    "startAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "currency" "ExpenseCurrency" NOT NULL,
    "targetDate" DATE,
    "accountId" TEXT,
    "categoryId" TEXT,
    "icon" TEXT NOT NULL DEFAULT 'piggy-bank',
    "color" TEXT NOT NULL DEFAULT '#5b6b7f',
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isSample" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "savings_goals_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "savings_goals_userId_idx" ON "savings_goals"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "_BudgetCategories_AB_unique" ON "_BudgetCategories"("A", "B");

-- CreateIndex
CREATE INDEX "_BudgetCategories_B_index" ON "_BudgetCategories"("B");

-- AddForeignKey
ALTER TABLE "savings_goals" ADD CONSTRAINT "savings_goals_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "savings_goals" ADD CONSTRAINT "savings_goals_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "expense_accounts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "savings_goals" ADD CONSTRAINT "savings_goals_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "expense_categories"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_BudgetCategories" ADD CONSTRAINT "_BudgetCategories_A_fkey" FOREIGN KEY ("A") REFERENCES "expense_budgets"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_BudgetCategories" ADD CONSTRAINT "_BudgetCategories_B_fkey" FOREIGN KEY ("B") REFERENCES "expense_categories"("id") ON DELETE CASCADE ON UPDATE CASCADE;
