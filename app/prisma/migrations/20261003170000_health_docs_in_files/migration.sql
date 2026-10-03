-- AlterTable
ALTER TABLE "health_documents" ADD COLUMN     "fileId" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "health_documents_fileId_key" ON "health_documents"("fileId");

-- AddForeignKey
ALTER TABLE "health_documents" ADD CONSTRAINT "health_documents_fileId_fkey" FOREIGN KEY ("fileId") REFERENCES "files"("id") ON DELETE CASCADE ON UPDATE CASCADE;

