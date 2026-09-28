-- CreateEnum
CREATE TYPE "CashflowDirection" AS ENUM ('RECEIVABLE', 'PAYABLE');

-- CreateTable
CREATE TABLE "cashflow_entries" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "direction" "CashflowDirection" NOT NULL,
    "person" TEXT NOT NULL,
    "description" TEXT,
    "amount" DECIMAL(14,2) NOT NULL,
    "currency" TEXT NOT NULL,
    "dueDate" DATE,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "cashflow_entries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cashflow_payments" (
    "id" TEXT NOT NULL,
    "entryId" TEXT NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "paidOn" DATE NOT NULL,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "cashflow_payments_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "cashflow_entries_userId_direction_idx" ON "cashflow_entries"("userId", "direction");

-- CreateIndex
CREATE INDEX "cashflow_payments_entryId_idx" ON "cashflow_payments"("entryId");

-- AddForeignKey
ALTER TABLE "cashflow_entries" ADD CONSTRAINT "cashflow_entries_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cashflow_payments" ADD CONSTRAINT "cashflow_payments_entryId_fkey" FOREIGN KEY ("entryId") REFERENCES "cashflow_entries"("id") ON DELETE CASCADE ON UPDATE CASCADE;

