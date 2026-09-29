-- AlterTable
ALTER TABLE "users" ADD COLUMN     "dataOwnerId" TEXT;

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_dataOwnerId_fkey" FOREIGN KEY ("dataOwnerId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Admin_Backup shares Administrator's data. No-op on a fresh database (the seed sets it there).
UPDATE "users" SET "dataOwnerId" = (SELECT "id" FROM "users" WHERE "email" = 'admin@dashboard.local')
WHERE "email" = 'backup_admin@dashboard.local';
