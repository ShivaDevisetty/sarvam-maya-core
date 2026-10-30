-- One admin, sessions the admin can end (ADR 0010).

-- The backup admin worked on the main admin's records through dataOwnerId, so it should own none of its own. If it
-- somehow does they would go with the account, so stop here, before anything has changed.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM "users" u
    WHERE (u."email" = 'backup_admin@dashboard.local' OR (u."role" = 'ADMIN' AND u."dataOwnerId" IS NOT NULL))
      AND (
        EXISTS (SELECT 1 FROM "expense_transactions" r WHERE r."userId" = u."id")
        OR EXISTS (SELECT 1 FROM "bank_accounts" r WHERE r."userId" = u."id")
        OR EXISTS (SELECT 1 FROM "credit_cards" r WHERE r."userId" = u."id")
        OR EXISTS (SELECT 1 FROM "loans" r WHERE r."userId" = u."id")
        OR EXISTS (SELECT 1 FROM "investment_accounts" r WHERE r."userId" = u."id")
        OR EXISTS (SELECT 1 FROM "cash_holdings" r WHERE r."userId" = u."id")
        OR EXISTS (SELECT 1 FROM "body_measurements" r WHERE r."userId" = u."id")
        OR EXISTS (SELECT 1 FROM "dexa_scans" r WHERE r."userId" = u."id")
        OR EXISTS (SELECT 1 FROM "health_documents" r WHERE r."userId" = u."id")
        OR EXISTS (SELECT 1 FROM "vault_items" r WHERE r."userId" = u."id")
        OR EXISTS (SELECT 1 FROM "files" r WHERE r."userId" = u."id")
      )
  ) THEN
    RAISE EXCEPTION 'The backup admin owns records of its own. Move them to the main admin, then deploy again.';
  END IF;
END $$;

-- Its own settings and activity go with it; audit history stays, without its name (actorId is SET NULL).
DELETE FROM "users"
WHERE "email" = 'backup_admin@dashboard.local' OR ("role" = 'ADMIN' AND "dataOwnerId" IS NOT NULL);

-- Any other admin made by an invite becomes a member, and so does a pending invite: the first admin is the one left.
UPDATE "users" SET "role" = 'MEMBER'
WHERE "role" = 'ADMIN' AND "id" <> (SELECT "id" FROM "users" WHERE "role" = 'ADMIN' ORDER BY "createdAt", "id" LIMIT 1);
UPDATE "invite_tokens" SET "role" = 'MEMBER' WHERE "role" = 'ADMIN';

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "sessionVersion" INTEGER NOT NULL DEFAULT 0,
ALTER COLUMN "role" SET DEFAULT 'MEMBER';

-- Exactly one admin, whatever the code does. Prisma can't describe a partial index, so it isn't in schema.prisma.
CREATE UNIQUE INDEX "users_single_admin" ON "users" ("role") WHERE "role" = 'ADMIN';
