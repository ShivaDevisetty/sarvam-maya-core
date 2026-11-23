# Production release runbook (NOT AUTHORIZED FOR EXECUTION)

This is a proposed sequence only. The current request authorizes no release,
migration, credential change, workflow dispatch, or production smoke test.

1. Obtain explicit release authorization and confirm the exact commit and review records.
2. Confirm `restore_reader` restore evidence, backup freshness, admin/owner credentials,
   VAPID status, alerting, and all P0 items in `docs/pending.md` are resolved.
3. Run the isolated PostgreSQL and Playwright validation plan; retain artifacts.
4. Review the finance migration on a disposable database and confirm application/schema
   compatibility. Never hand-edit a deployed migration.
5. Verify the production backup/restore point and the PROD workflow's required manual
   inputs. Confirm `main` and branch protections in GitHub, not only local YAML.
6. Stage the Vercel build through the approved PROD workflow without promoting it.
7. Execute the read-only preflight checks, then apply the migration only through the
   approved PROD pipeline after backup succeeds.
8. Promote the staged deployment, run only documented non-destructive smoke checks,
   and watch errors/health signals.
9. If application-only failure occurs, use Vercel Instant Rollback. If a migration/data
   failure occurs, stop writes, roll back the app, and follow the documented Neon
   restore/forward-fix procedure; do not invent a reverse migration.

Current recommendation: **NO-GO**. CI database, browser, restore, and device evidence
is missing, and the prepared migration is not active.
