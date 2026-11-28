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
tests ran on the laptop, and CI's browser tests passed on 28 Nov (below).

## Before releasing this pass

1. A feature-branch push and a manual **Web stages** run with `screens` on: **done 28 Nov**, run
   [46133953430](https://github.com/ShivaDevisetty/sarvam-maya-core/actions/runs/46133953430) on `873ab1e`: Checks and Build & test passed, 33 browser tests plus 38 in the screens
   pass, including `e2e/finance.spec.ts` at laptop and phone width (signed-out 401, owner scoping, create/edit/delete).
2. The iPhone blur fix (`8f4ff9a`, on the same branch) checked on a real iPhone, installed from the Home Screen
   (`docs/ios-top-edge.md`).
3. The release P0s in `docs/pending.md`: P0-1 (restore test), P0-2 (admin password) and P0-3 (Neon owner password) are
   done as of 28 Nov, with run evidence there; P0-4's new VAPID keys are live and wait only on the owner's device check.

Not verified anywhere: the installed web app (Home Screen) and physical phones. Releasing to production needs the
owner's separate approval; nothing in this pass grants it.
