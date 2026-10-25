-- AlterTable
ALTER TABLE "financial_documents" ADD COLUMN     "fileId" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "financial_documents_fileId_key" ON "financial_documents"("fileId");

-- AddForeignKey
ALTER TABLE "financial_documents" ADD CONSTRAINT "financial_documents_fileId_fkey" FOREIGN KEY ("fileId") REFERENCES "files"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Module uploads live on the Documents shelf (images too), so they never mix into the Photos gallery.
UPDATE "files" SET "category" = 'DOCUMENT' WHERE "folder" IN ('My IDs', 'Fitness') AND "category" = 'PHOTO';
-- Spending account logos: into Files › Documents › Spending.
UPDATE "files" SET "category" = 'DOCUMENT', "folder" = COALESCE("folder", 'Spending')
WHERE "id" IN (SELECT "logoFileId" FROM "expense_accounts" WHERE "logoFileId" IS NOT NULL) AND "category" = 'PHOTO';
