-- One transaction (Prisma doesn't wrap PostgreSQL migrations itself), with a bounded wait: if the short lock on users
-- and expense_accounts that adding the foreign keys takes can't be had within 5 s, all of it rolls back instead of
-- holding writes behind a long transaction. Recovery: docs/deploy.md, ADR 0027.
BEGIN;
SET LOCAL lock_timeout = '5s';

-- CreateTable
CREATE TABLE "account_reconciliation_events" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "periodEnd" DATE NOT NULL,
    "event" TEXT NOT NULL,
    "statementBalance" DECIMAL(14,2) NOT NULL,
    "appBalance" DECIMAL(14,2) NOT NULL,
    "changes" JSONB NOT NULL DEFAULT '[]',
    "at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "account_reconciliation_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "account_reconciliation_events_userId_accountId_periodEnd_at_idx" ON "account_reconciliation_events"("userId", "accountId", "periodEnd", "at");

-- AddForeignKey
ALTER TABLE "account_reconciliation_events" ADD CONSTRAINT "account_reconciliation_events_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "account_reconciliation_events" ADD CONSTRAINT "account_reconciliation_events_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "expense_accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

COMMIT;
