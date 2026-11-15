-- CreateEnum
CREATE TYPE "InterestStyle" AS ENUM ('NONE', 'IN_MONTHLY', 'US_APR', 'UK_AER', 'UK_APR');

-- CreateEnum
CREATE TYPE "InterestRollover" AS ENUM ('SIMPLE', 'COMPOUND');

-- AlterTable
ALTER TABLE "loans" ADD COLUMN     "interestRollover" "InterestRollover" NOT NULL DEFAULT 'SIMPLE',
ADD COLUMN     "interestStyle" "InterestStyle" NOT NULL DEFAULT 'NONE';

-- AlterTable
ALTER TABLE "cashflow_entries" ADD COLUMN     "interestRate" DECIMAL(7,4),
ADD COLUMN     "interestRollover" "InterestRollover" NOT NULL DEFAULT 'SIMPLE',
ADD COLUMN     "interestStyle" "InterestStyle" NOT NULL DEFAULT 'NONE',
ADD COLUMN     "monthlyDue" DECIMAL(14,2),
ADD COLUMN     "startDate" DATE;

-- CreateTable
CREATE TABLE "loan_payments" (
    "id" TEXT NOT NULL,
    "loanId" TEXT NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "paidOn" DATE NOT NULL,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "loan_payments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "loan_attachments" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "fileId" TEXT NOT NULL,
    "cashflowEntryId" TEXT,
    "cashflowPaymentId" TEXT,
    "loanId" TEXT,
    "loanPaymentId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "loan_attachments_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "loan_payments_loanId_idx" ON "loan_payments"("loanId");

-- CreateIndex
CREATE UNIQUE INDEX "loan_attachments_fileId_key" ON "loan_attachments"("fileId");

-- CreateIndex
CREATE INDEX "loan_attachments_userId_idx" ON "loan_attachments"("userId");

-- CreateIndex
CREATE INDEX "loan_attachments_cashflowEntryId_idx" ON "loan_attachments"("cashflowEntryId");

-- CreateIndex
CREATE INDEX "loan_attachments_cashflowPaymentId_idx" ON "loan_attachments"("cashflowPaymentId");

-- CreateIndex
CREATE INDEX "loan_attachments_loanId_idx" ON "loan_attachments"("loanId");

-- CreateIndex
CREATE INDEX "loan_attachments_loanPaymentId_idx" ON "loan_attachments"("loanPaymentId");

-- AddForeignKey
ALTER TABLE "loan_payments" ADD CONSTRAINT "loan_payments_loanId_fkey" FOREIGN KEY ("loanId") REFERENCES "loans"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "loan_attachments" ADD CONSTRAINT "loan_attachments_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "loan_attachments" ADD CONSTRAINT "loan_attachments_fileId_fkey" FOREIGN KEY ("fileId") REFERENCES "files"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "loan_attachments" ADD CONSTRAINT "loan_attachments_cashflowEntryId_fkey" FOREIGN KEY ("cashflowEntryId") REFERENCES "cashflow_entries"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "loan_attachments" ADD CONSTRAINT "loan_attachments_cashflowPaymentId_fkey" FOREIGN KEY ("cashflowPaymentId") REFERENCES "cashflow_payments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "loan_attachments" ADD CONSTRAINT "loan_attachments_loanId_fkey" FOREIGN KEY ("loanId") REFERENCES "loans"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "loan_attachments" ADD CONSTRAINT "loan_attachments_loanPaymentId_fkey" FOREIGN KEY ("loanPaymentId") REFERENCES "loan_payments"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Loans that already have a rate meant % a year (ADR 0020).
UPDATE "loans" SET "interestStyle" = 'US_APR' WHERE "interestRate" IS NOT NULL;

-- Hand-written: Prisma 5 can't declare CHECK constraints.
ALTER TABLE "cashflow_entries"
  ADD CONSTRAINT "cashflow_entries_interest_rate_check" CHECK ("interestRate" IS NULL OR ("interestRate" >= 0 AND "interestRate" <= 999.9999)),
  ADD CONSTRAINT "cashflow_entries_interest_needs_rate_check" CHECK ("interestStyle" = 'NONE' OR "interestRate" IS NOT NULL),
  ADD CONSTRAINT "cashflow_entries_monthly_due_check" CHECK ("monthlyDue" IS NULL OR "monthlyDue" > 0);
ALTER TABLE "loan_payments" ADD CONSTRAINT "loan_payments_amount_check" CHECK ("amount" > 0);
ALTER TABLE "loan_attachments" ADD CONSTRAINT "loan_attachments_one_owner_check"
  CHECK (num_nonnulls("cashflowEntryId", "cashflowPaymentId", "loanId", "loanPaymentId") = 1);
