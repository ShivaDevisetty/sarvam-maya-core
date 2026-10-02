-- Identity & Legal was renamed to My IDs: its proof photos/PDFs keep living in the Files folder of the same name.
UPDATE "files" SET "folder" = 'My IDs' WHERE "folder" = 'Identity & Legal';
