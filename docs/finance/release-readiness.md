# Finance release readiness

This work is not production-ready and Gate 2 is not complete. The prepared Prisma migration has not been applied or exercised against production Neon. The repository backlog still contains unresolved backup restore, credential rotation and device-validation findings; see `docs/pending.md`.

No commit, push, merge, deployment, production migration or production-secret change was performed. The salary planning route uses the authorized-user guard and a row-locked transaction so concurrent writes cannot overwrite unrelated preference keys; pure transformation checks pass, but database-backed execution remains a CI task. Before release, run migration review, disposable-database validation, API negative authorization tests, CI browser coverage and the documented restore/device gates.

## Current release gate

Recommendation: **NO-GO** for production. Local checks are green, but the required
isolated database authorization/concurrency evidence, migration execution on a
throwaway database, browser E2E evidence, restore test, and physical device evidence
are absent. The exact trigger analysis is in [deployment-trigger-map.md](./deployment-trigger-map.md);
the proposed release sequence is explicitly non-executable in
[production-release-runbook.md](./production-release-runbook.md).

The `restore_reader` restore test is still a P0 backlog item and is due 2 December
2026 unless repository evidence proves otherwise. Admin credential, Neon owner
credential, VAPID private-key verification/rotation, and other `docs/pending.md`
items remain release gates rather than assumptions.
