-- Bank accounts: add the bank name and an account type, and index by owner.
ALTER TABLE "bank_accounts" ADD COLUMN "institution" TEXT,
ADD COLUMN "accountType" TEXT NOT NULL DEFAULT 'savings';

CREATE INDEX "bank_accounts_userId_idx" ON "bank_accounts"("userId");
