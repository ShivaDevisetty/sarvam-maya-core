-- AlterTable
ALTER TABLE "notes" ADD COLUMN     "deletedAt" TIMESTAMP(3),
ADD COLUMN     "pinned" BOOLEAN NOT NULL DEFAULT false;

