-- Accent colour is replaced by a two-tone palette; every account starts on the default (spec: migrate everyone to default).
-- AlterTable
ALTER TABLE "users" DROP COLUMN "accentColor",
ADD COLUMN     "palette" TEXT NOT NULL DEFAULT 'cyprus-sand';

