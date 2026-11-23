# Isolated CI validation plan

Status: prepared locally, not triggered. This plan is for a short-lived GitHub
Actions job only; it is not a DEV/staging environment.

## Proposed non-deploying contract

The eventual caller must run on `pull_request` or an explicitly approved manual
dispatch, use a PostgreSQL service container, and set only synthetic values:

```yaml
services:
  postgres:
    image: postgres:17-alpine
    env:
      POSTGRES_USER: finance_ci
      POSTGRES_PASSWORD: finance_ci_only
      POSTGRES_DB: sarvix_ci
    ports: ["5432:5432"]
```

Required variable names are `DATABASE_URL`, `DIRECT_URL`, `FINANCE_CI_DATABASE_URL`,
`BASE`, `AUDIT_EMAIL`, `AUDIT_PASSWORD`, and `CI`. No production value may be
passed to this job. A hard guard must reject non-local hosts, Neon/Vercel-looking
hosts, and any run without `CI=true`.

The proposal must run, in order:

1. `npm ci --no-audit --no-fund` in `apps/web`.
2. `npx prisma migrate deploy` against the service container.
3. `npm run check:all`, `npx tsc --noEmit`, `npx prisma validate`, and `npm run build`.
4. Database/API ownership, concurrency, rollback and schema-not-migrated tests.
5. Playwright against the ephemeral app and seeded synthetic account.
6. `flutter analyze`, `flutter test`, and any safe Flutter build check.

The focused browser entry point is `npx playwright test --project=finance-desktop
--project=finance-phone`; the existing `stage-web.yml` already installs Chromium,
starts the seeded app on the throwaway database, and runs the full Playwright
suite. The added finance suite is selected by those two projects and does not
run against a live URL.

Expected non-sensitive artifacts: JUnit/test output, Prisma migration log,
Playwright HTML report/screenshots/traces, accessibility output, Flutter test
output, and a concise release-gate report. Never upload cookies, connection
strings, production records, or secret-bearing logs.

## Activation boundary

No active workflow was added by this pass. The YAML above is intentionally a
plan, because adding a push-triggered workflow to `.github/workflows` would make
the current uncommitted worktree publish-sensitive. A later authorized change
must prove its caller cannot reach `.github/workflows/prod.yml`, Vercel production,
Neon, or production secrets before activation.
