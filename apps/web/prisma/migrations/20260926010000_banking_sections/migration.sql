-- AlterTable
ALTER TABLE "bank_accounts" ADD COLUMN     "accountNumberEnc" TEXT,
ADD COLUMN     "apy" DECIMAL(6,3),
ADD COLUMN     "customerService" TEXT,
ADD COLUMN     "last4" TEXT,
ADD COLUMN     "openedDate" TIMESTAMP(3),
ADD COLUMN     "routingNumberEnc" TEXT,
ADD COLUMN     "website" TEXT,
ALTER COLUMN "accountType" SET DEFAULT 'checking';

-- AlterTable
ALTER TABLE "transactions" ADD COLUMN     "accountRef" TEXT,
ADD COLUMN     "merchant" TEXT;

-- CreateTable
CREATE TABLE "credit_cards" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "cardName" TEXT NOT NULL,
    "issuer" TEXT,
    "last4" TEXT,
    "currency" TEXT NOT NULL,
    "creditLimit" DECIMAL(12,2),
    "currentBalance" DECIMAL(12,2) NOT NULL,
    "apr" DECIMAL(6,3),
    "expiration" TEXT,
    "annualFee" DECIMAL(10,2),
    "rewardsType" TEXT,
    "autopay" TEXT NOT NULL DEFAULT 'off',
    "statementDay" INTEGER,
    "paymentDueDay" INTEGER,
    "accountNumberEnc" TEXT,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "credit_cards_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "loans" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "lender" TEXT NOT NULL,
    "loanType" TEXT NOT NULL DEFAULT 'personal',
    "currency" TEXT NOT NULL,
    "originalAmount" DECIMAL(14,2),
    "currentBalance" DECIMAL(14,2) NOT NULL,
    "interestRate" DECIMAL(6,3),
    "monthlyPayment" DECIMAL(12,2),
    "startDate" TIMESTAMP(3),
    "endDate" TIMESTAMP(3),
    "loanNumberEnc" TEXT,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "loans_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "investment_accounts" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "institution" TEXT NOT NULL,
    "accountType" TEXT NOT NULL DEFAULT 'brokerage',
    "accountName" TEXT,
    "last4" TEXT,
    "currency" TEXT NOT NULL,
    "currentValue" DECIMAL(14,2) NOT NULL,
    "contributions" DECIMAL(14,2),
    "costBasis" DECIMAL(14,2),
    "beneficiary" TEXT,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "investment_accounts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cash_holdings" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "holdingType" TEXT NOT NULL DEFAULT 'physical_cash',
    "currency" TEXT NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "location" TEXT,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "cash_holdings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "financial_documents" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "docType" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "docDate" TIMESTAMP(3),
    "ownerRef" TEXT,
    "fileName" TEXT NOT NULL,
    "providerPath" TEXT NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "mimeType" TEXT NOT NULL,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "financial_documents_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "credit_cards_userId_idx" ON "credit_cards"("userId");

-- CreateIndex
CREATE INDEX "loans_userId_idx" ON "loans"("userId");

-- CreateIndex
CREATE INDEX "investment_accounts_userId_idx" ON "investment_accounts"("userId");

-- CreateIndex
CREATE INDEX "cash_holdings_userId_idx" ON "cash_holdings"("userId");

-- CreateIndex
CREATE INDEX "financial_documents_userId_ownerRef_idx" ON "financial_documents"("userId", "ownerRef");

-- CreateIndex
CREATE INDEX "transactions_userId_date_idx" ON "transactions"("userId", "date");

-- AddForeignKey
ALTER TABLE "credit_cards" ADD CONSTRAINT "credit_cards_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "loans" ADD CONSTRAINT "loans_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "investment_accounts" ADD CONSTRAINT "investment_accounts_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cash_holdings" ADD CONSTRAINT "cash_holdings_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "financial_documents" ADD CONSTRAINT "financial_documents_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

