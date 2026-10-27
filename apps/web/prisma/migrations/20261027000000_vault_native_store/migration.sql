-- AlterTable: add native VaultItem store columns and clean up legacy fields
ALTER TABLE "vault_items" 
  ADD COLUMN IF NOT EXISTS "title" TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS "username" TEXT,
  ADD COLUMN IF NOT EXISTS "ciphertext" TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS "iv" TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS "authTag" TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS "favorite" BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE "vault_items" 
  DROP COLUMN IF EXISTS "titleEnc",
  DROP COLUMN IF EXISTS "titleIv",
  DROP COLUMN IF EXISTS "secretEnc",
  DROP COLUMN IF EXISTS "secretIv",
  DROP COLUMN IF EXISTS "collection";

