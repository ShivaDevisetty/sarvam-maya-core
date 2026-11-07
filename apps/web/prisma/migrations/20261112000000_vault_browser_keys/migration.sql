-- AlterTable
ALTER TABLE "vault_items" ADD COLUMN     "format" INTEGER NOT NULL DEFAULT 1;

-- CreateTable
CREATE TABLE "vault_keys" (
    "userId" TEXT NOT NULL,
    "salt" TEXT NOT NULL,
    "iterations" INTEGER NOT NULL,
    "wrappedKey" TEXT NOT NULL,
    "wrappedKeyIv" TEXT NOT NULL,
    "recoveryKey" TEXT NOT NULL,
    "recoveryKeyIv" TEXT NOT NULL,
    "authSealed" TEXT NOT NULL,
    "authIv" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "vault_keys_pkey" PRIMARY KEY ("userId")
);

-- AddForeignKey
ALTER TABLE "vault_keys" ADD CONSTRAINT "vault_keys_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

