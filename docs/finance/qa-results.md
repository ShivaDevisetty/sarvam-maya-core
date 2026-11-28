# Finance Gate 2 QA results

Executed after the current implementation slice and final parity additions:

- `npm run check:all` from `apps/web/`
- `npm run check:finance-math`
- `npx tsc --noEmit`
- `npm run build`
- `flutter analyze` from `apps/mobile/`
- `flutter test` from `apps/mobile/`
- Problems scan on changed web and Flutter files: no errors found
- `git diff --check`: no whitespace errors; Git reports the existing API-client line-ending normalization warning

Results:

- `npm run check:all`: passed, all 52 checks
- `npm run check:finance-math`: passed
- `npx tsc --noEmit`: passed
- `npm run build`: passed
- `flutter analyze`: passed, no issues found
- `flutter test`: passed, 170 tests
- `check:planning-preferences`: passed; validates legacy/corrupt preferences, input boundaries, replacement, deletion, preservation of unrelated keys and the salary-plan data contract.
- Flutter API test: passed for salary-plan retrieval and update payloads; this is not database concurrency evidence.
- Native debt/IOU and remittance API paths are covered by the full Flutter suite; the native debt estimate remains explicitly an estimate rather than a detailed amortization ledger.
- `npx prisma validate`: passed
- `npx prisma generate`: passed
- Problems scan after the final web and Flutter edits: no errors found
- `git diff --check`: passed; Git reports only the existing API-client CRLF-to-LF normalization warning

The repository's existing checks and Flutter tests are the baseline. New finance math checks cover FX rounding, goal delay, missing contributions, sinking funds and debt strategy completion. Focused planning-preference coverage verifies legacy/corrupt values, validation, preservation and CRUD transformation behavior. Focused Flutter API coverage verifies remittance history parsing and authenticated subscription check-in payloads. The final web slice also type-checks/builds the authenticated remittance, FX-threshold, subscription-charge, usage-check-in, IOU-draft, trip-rollup and payoff-comparison paths.

Browser E2E was not run locally because repository rules require the CI/DEV environment rather than a local server. Database-backed authorization, migration upgrade/rollback, cross-user isolation and API schema-not-migrated tests remain unverified because no permitted disposable database was available. Physical Android device validation remains blocked by the repository's existing device prerequisite.

## Combined validation pass

The trigger and safety audit is recorded in [deployment-trigger-map.md](./deployment-trigger-map.md).
The isolated test contract is recorded in [ci-validation-plan.md](./ci-validation-plan.md)
and [integration-test-matrix.md](./integration-test-matrix.md). No GitHub Actions
workflow was dispatched, no local changes were published, and no production or
Neon URL was contacted.

Additional evidence status:

- Local web checks and Flutter checks: PASS as listed above.
- Disposable PostgreSQL ownership/concurrency/migration tests: PREPARED, NOT RUN.
- Browser E2E and Gate 1 visual comparison: PREPARED, NOT RUN; local execution is
  prohibited by repository rules and no CI run was authorized.
- The focused finance Playwright suite is now prepared in `apps/web/e2e/finance.spec.ts`
  with desktop and 390px phone projects; it remains NOT RUN until the existing
  throwaway-DB stage executes.
- Planning GET now uses a normal preference read; PUT/DELETE retain row-locked
  read-modify-write transactions with 5-second wait/timeout bounds and generic
  retryable handling for Prisma transaction timeout/deadlock codes. PostgreSQL
  concurrency behavior remains unproven until CI.
- Physical Android/iOS validation: BLOCKED by missing approved device/emulator evidence.
- Production deployment and migration: NOT AUTHORIZED and NOT RUN.

## 28 Nov 2026 pass (laptop, local commits only)

| Command | Exit | Result |
|---|---|---|
| `npx tsc --noEmit --noUnusedLocals --noUnusedParameters` (apps/web) | 0 | no errors |
| `npm run check:all` | 0 | 53 checks passed, including `check:planning` (new `affordByDate` cases), `check:budget` (cancel-by fields), `check:finance-math` (the shared payoff cases) |
| `npm run build` | 0 | built |
| `flutter analyze` | 0 | no issues |
| `flutter test` | 0 | 197 passed, 13 new in `finance_math_test.dart` (the shared cases, snowball and avalanche: months, interest and remaining all equal to the web's) |

Then, on 28 Nov after the owner's go-ahead: the feature branch was pushed and CI's Web stages ran with `screens` on,
run [46133953430](https://github.com/ShivaDevisetty/sarvam-maya-core/actions/runs/46133953430) on `873ab1e`: Stage 1 Checks and Stage 2 Build & test passed (a fresh database
migrated and seeded, the build, 33 browser tests plus 38 in the screens pass, the smoke and storage checks), including
`e2e/finance.spec.ts` at laptop and phone width. Still not run: the installed web app and real phones. The previous finance browser tests (`e2e/finance.spec.ts`) passed
in PROD runs 46055135566 and 46075997297 on 27 Nov.
