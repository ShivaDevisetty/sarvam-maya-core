-- Files: hide a file from its shelf until View > Show > Hidden items is on.
-- AlterTable
ALTER TABLE "files" ADD COLUMN     "hidden" BOOLEAN NOT NULL DEFAULT false;

