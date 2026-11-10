-- CreateTable
CREATE TABLE "error_logs" (
    "id" TEXT NOT NULL,
    "fingerprint" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "route" TEXT,
    "frame" TEXT,
    "platform" TEXT,
    "role" TEXT,
    "release" TEXT,
    "count" INTEGER NOT NULL DEFAULT 1,
    "ipHash" TEXT,
    "firstSeen" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastSeen" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "error_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "error_logs_fingerprint_key" ON "error_logs"("fingerprint");

-- CreateIndex
CREATE INDEX "error_logs_lastSeen_idx" ON "error_logs"("lastSeen");

-- CreateIndex
CREATE INDEX "error_logs_ipHash_firstSeen_idx" ON "error_logs"("ipHash", "firstSeen");

