-- Remove the chatbot: its conversation log table and its permission value.
-- Rows that used the CHATBOT value are deleted first so the enum can be rebuilt without it.
DROP TABLE "chat_messages";

DELETE FROM "module_permissions" WHERE "module" = 'CHATBOT';
DELETE FROM "notification_preferences" WHERE "module" = 'CHATBOT';
DELETE FROM "activity_logs" WHERE "module" = 'CHATBOT';

CREATE TYPE "ModuleName_new" AS ENUM ('DASHBOARD', 'FITNESS', 'CALENDAR', 'DEADLINES', 'TASKS', 'NOTES', 'FILES', 'VISA_TRACKER', 'FINANCE', 'BANKING', 'SUBSCRIPTIONS', 'BILLS', 'HABITS', 'FAMILY', 'TRAVEL', 'VAULT', 'SETTINGS');

ALTER TABLE "module_permissions" ALTER COLUMN "module" TYPE "ModuleName_new" USING ("module"::text::"ModuleName_new");
ALTER TABLE "notification_preferences" ALTER COLUMN "module" TYPE "ModuleName_new" USING ("module"::text::"ModuleName_new");
ALTER TABLE "activity_logs" ALTER COLUMN "module" TYPE "ModuleName_new" USING ("module"::text::"ModuleName_new");
DROP TYPE "ModuleName";
ALTER TYPE "ModuleName_new" RENAME TO "ModuleName";
