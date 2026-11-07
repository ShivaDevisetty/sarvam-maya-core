-- Fails when any account has users."dataOwnerId" set. The column is still in the schema, but nothing sets it and
-- nothing may: an account with it would work on another account's records (dataOwnerOf in src/lib/auth.ts;
-- docs/security.md, open findings). Read-only. Run by the pipelines with `prisma db execute`: against the throwaway
-- database after the smoke tests (.github/workflows/stage-web.yml) and against Neon before migrating (prod.yml).
DO $$
DECLARE shared integer;
BEGIN
  SELECT count(*) INTO shared FROM "users" WHERE "dataOwnerId" IS NOT NULL;
  IF shared > 0 THEN
    RAISE EXCEPTION '% account(s) have dataOwnerId set, so they work on another account''s records. Clear it (UPDATE users SET "dataOwnerId" = NULL) and find what set it.', shared;
  END IF;
END $$;
