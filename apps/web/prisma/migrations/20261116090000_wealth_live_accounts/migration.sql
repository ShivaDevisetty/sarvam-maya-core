-- AlterTable
ALTER TABLE "expense_accounts" ADD COLUMN     "includeInWealth" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "wealthLinkRef" TEXT;

