-- CreateTable
CREATE TABLE "vault_pin_devices" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "verifier" TEXT NOT NULL,
    "shareEnc" TEXT NOT NULL,
    "failures" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastUsedAt" TIMESTAMP(3),

    CONSTRAINT "vault_pin_devices_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "vault_pin_devices_userId_idx" ON "vault_pin_devices"("userId");

-- AddForeignKey
ALTER TABLE "vault_pin_devices" ADD CONSTRAINT "vault_pin_devices_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

