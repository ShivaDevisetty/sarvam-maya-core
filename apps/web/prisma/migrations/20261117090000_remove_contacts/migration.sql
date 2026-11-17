-- Contacts is removed (ADR 0023). On the owner's choice its rows are deleted with no archive; the ways back are the
-- restore point PROD takes before this migration and, for about two weeks, the daily backups in the admin's Drive.
-- Data-losing: approve this folder's name (approve_destructive) when releasing. Released after the code that stopped
-- reading the table, so no live build reads it once it's gone.

-- DropForeignKey
ALTER TABLE "contacts" DROP CONSTRAINT "contacts_userId_fkey";

-- DropTable
DROP TABLE "contacts";

-- The pictures picked for contact relationships (Family, Friend, ...) have nothing left to belong to.
DELETE FROM "item_looks" WHERE "kind" = 'contact-relationship';

-- Calendar's private feed no longer has a birthdays layer.
UPDATE "calendar_feeds" SET "layers" = array_remove("layers", 'birthdays') WHERE 'birthdays' = ANY("layers");

-- AlterTable
ALTER TABLE "calendar_feeds" ALTER COLUMN "layers" SET DEFAULT ARRAY['events', 'tasks', 'bills', 'renewals', 'trips', 'ids']::TEXT[];
