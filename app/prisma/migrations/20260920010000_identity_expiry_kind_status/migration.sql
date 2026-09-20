-- Replace the noExpiry flag with an expiry option plus a stored status.
ALTER TABLE "identity_records" ADD COLUMN "expiryKind" TEXT NOT NULL DEFAULT 'date',
ADD COLUMN "status" TEXT;

-- Keep existing rows: a row marked noExpiry becomes "Not applicable".
UPDATE "identity_records" SET "expiryKind" = 'na' WHERE "noExpiry" = true;

ALTER TABLE "identity_records" DROP COLUMN "noExpiry";
ALTER TABLE "identity_records" ALTER COLUMN "isCustomType" SET DEFAULT true;
UPDATE "identity_records" SET "isCustomType" = true;
