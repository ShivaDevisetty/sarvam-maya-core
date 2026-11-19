-- AlterTable
ALTER TABLE "users" ADD COLUMN     "lastOpenedOn" DATE,
ADD COLUMN     "txReminder" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "txReminderHour" INTEGER NOT NULL DEFAULT 20,
ADD COLUMN     "txReminderMode" TEXT NOT NULL DEFAULT 'unopened',
ADD COLUMN     "txReminderSentOn" DATE;

