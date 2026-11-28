# Finance release readiness

Updated 28 Nov 2026.

## What is live

The finance work up to `b9f467b` is on production. PROD runs 46055135566 (`7b089ca`, 27 Nov) and 46075997297 (`b9f467b`,
27 Nov) passed every gate: the review guard, Checks, Build & test (a fresh database migrated from scratch and seeded,
the build, every browser test including `e2e/finance.spec.ts` at laptop and phone width, the smoke test of every page
and API), the staged build, a Neon restore point, and the release. The first of those applied
`20261122120000_finance_gate2_tracking` to production, after the restore point `prod-pre-migrate-46055135566`.

## What this pass adds (not released)

Local commits on `feat/sarvam-maya-core` after `8f4ff9a`: #6 by date, #16 cancel-by editing, and the shared payoff rules
and test cases for the web and Flutter (`financeVectors.json`). No new migration. Static checks, the build and the Flutter
tests ran on the laptop; the browser tests haven't run for these changes yet (see below).

## Before releasing this pass

1. A feature-branch push and a manual **Web stages** run (`.github/workflows/stage-web.yml`, `workflow_dispatch`, with
   `screens` on for real-app screenshots). It doesn't deploy. Not done yet; it needs the owner's go-ahead.
2. The iPhone blur fix (`8f4ff9a`, on the same branch) checked on a real iPhone, installed from the Home Screen
   (`docs/ios-top-edge.md`).
3. The release P0s in `docs/pending.md`, still open: the `restore_reader` restore test (due **2 Dec 2026**, blocked on
   `NEON_RESTORE_READER_URL`), the admin password, the Neon owner password, and the VAPID key. Releases on 27 Nov went
   out with these open at the owner's instruction; that didn't resolve them.

Not verified anywhere: the installed web app (Home Screen) and physical phones. Releasing to production needs the
owner's separate approval; nothing in this pass grants it.
