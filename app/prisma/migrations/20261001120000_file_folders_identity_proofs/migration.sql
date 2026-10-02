-- AlterTable
ALTER TABLE "files" ADD COLUMN     "folder" TEXT,
ADD COLUMN     "identityRecordId" TEXT;

-- AddForeignKey
ALTER TABLE "files" ADD CONSTRAINT "files_identityRecordId_fkey" FOREIGN KEY ("identityRecordId") REFERENCES "identity_records"("id") ON DELETE SET NULL ON UPDATE CASCADE;

