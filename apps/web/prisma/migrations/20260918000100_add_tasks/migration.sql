-- Add the replacement To Do module without deleting existing Notes data.
CREATE TYPE "ModuleName_new" AS ENUM ('DASHBOARD', 'FITNESS', 'CALENDAR', 'DEADLINES', 'TASKS', 'NOTES', 'FILES', 'VISA_TRACKER', 'FINANCE', 'BANKING', 'SUBSCRIPTIONS', 'BILLS', 'HABITS', 'FAMILY', 'TRAVEL', 'CHATBOT', 'VAULT', 'SETTINGS');

ALTER TABLE "module_permissions" ALTER COLUMN "module" TYPE "ModuleName_new" USING ("module"::text::"ModuleName_new");
ALTER TABLE "notification_preferences" ALTER COLUMN "module" TYPE "ModuleName_new" USING ("module"::text::"ModuleName_new");
ALTER TABLE "activity_logs" ALTER COLUMN "module" TYPE "ModuleName_new" USING ("module"::text::"ModuleName_new");
DROP TYPE "ModuleName";
ALTER TYPE "ModuleName_new" RENAME TO "ModuleName";

CREATE TABLE "tasks" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "notes" TEXT,
    "list" TEXT NOT NULL DEFAULT 'Tasks',
    "dueDate" TIMESTAMP(3),
    "reminderAt" TIMESTAMP(3),
    "completed" BOOLEAN NOT NULL DEFAULT false,
    "important" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "tasks_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "tasks_userId_completed_idx" ON "tasks"("userId", "completed");
CREATE INDEX "tasks_userId_list_idx" ON "tasks"("userId", "list");
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
