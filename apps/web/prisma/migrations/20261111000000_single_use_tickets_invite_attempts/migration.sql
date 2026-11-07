-- AlterTable
ALTER TABLE "users" ADD COLUMN     "driveTicketId" TEXT;

-- AlterTable
ALTER TABLE "invite_tokens" ADD COLUMN     "attempts" INTEGER NOT NULL DEFAULT 0;

