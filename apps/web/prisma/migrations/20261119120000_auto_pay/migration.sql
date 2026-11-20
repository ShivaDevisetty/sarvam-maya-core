-- AlterTable
ALTER TABLE "users" ADD COLUMN     "autoPay" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "autoPayAccountId" TEXT,
ADD COLUMN     "autoPayDate" TEXT NOT NULL DEFAULT 'due',
ADD COLUMN     "autoPayOneOff" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "autoPayRepeating" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "autoPaySince" DATE,
ADD COLUMN     "autoPaySubscriptions" BOOLEAN NOT NULL DEFAULT true;

