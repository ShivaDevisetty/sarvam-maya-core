-- AlterTable
ALTER TABLE "users" ADD COLUMN     "notifyIdExpiry" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "notifyTaskReminders" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "tasks" ADD COLUMN     "reminderPushedAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "identity_records" ADD COLUMN     "expiryAlertedFor" DATE;

