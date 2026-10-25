-- CreateTable
CREATE TABLE "balance_snapshots" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "recordRef" TEXT NOT NULL,
    "section" TEXT NOT NULL,
    "currency" TEXT NOT NULL,
    "balance" DECIMAL(14,2) NOT NULL,
    "capturedOn" DATE NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "balance_snapshots_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "balance_snapshots_userId_capturedOn_idx" ON "balance_snapshots"("userId", "capturedOn");

-- CreateIndex
CREATE UNIQUE INDEX "balance_snapshots_userId_recordRef_capturedOn_key" ON "balance_snapshots"("userId", "recordRef", "capturedOn");

-- AddForeignKey
ALTER TABLE "balance_snapshots" ADD CONSTRAINT "balance_snapshots_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Backfill: one snapshot per existing record for the current month, so the net-worth line is not empty on
-- first run. Past months are not invented.
INSERT INTO "balance_snapshots" ("id", "userId", "recordRef", "section", "currency", "balance", "capturedOn")
SELECT gen_random_uuid()::text, "userId", 'accounts:' || "id", 'accounts', "currency", "currentBalance", date_trunc('month', CURRENT_DATE)::date FROM "bank_accounts"
UNION ALL
SELECT gen_random_uuid()::text, "userId", 'cards:' || "id", 'cards', "currency", "currentBalance", date_trunc('month', CURRENT_DATE)::date FROM "credit_cards"
UNION ALL
SELECT gen_random_uuid()::text, "userId", 'loans:' || "id", 'loans', "currency", "currentBalance", date_trunc('month', CURRENT_DATE)::date FROM "loans"
UNION ALL
SELECT gen_random_uuid()::text, "userId", 'investments:' || "id", 'investments', "currency", "currentValue", date_trunc('month', CURRENT_DATE)::date FROM "investment_accounts"
UNION ALL
SELECT gen_random_uuid()::text, "userId", 'cash:' || "id", 'cash', "currency", "amount", date_trunc('month', CURRENT_DATE)::date FROM "cash_holdings"
ON CONFLICT DO NOTHING;
