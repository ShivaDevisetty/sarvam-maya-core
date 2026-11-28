# Deployment trigger map

Audit date: 2026-11-22. This is a read-only repository audit. No workflow was
started and no GitHub or provider state was changed.

| Trigger | Evidence | Effect | Classification |
|---|---|---|---|
| Pull request | `.github/workflows/dev.yml` `pull_request` | Runs change detection, review checks, and reusable web/Flutter stages. The local file does not prove the workflow is enabled in GitHub. | SAFE TO VALIDATE, UNKNOWN REMOTE ENABLEMENT |
| Push to `feat/sarvam-maya-core` | `.github/workflows/dev.yml` `push.branches` | After checks, the `dev` job can run `prisma migrate deploy` and Vercel deploy/alias using DEV-labelled secrets. | POTENTIALLY DEPLOYING; DO NOT PUSH |
| Manual DEV dispatch | `.github/workflows/dev.yml` `workflow_dispatch` | Can run the same checks and, when secrets are present, deploy the DEV-labelled Vercel/Neon path. | POTENTIALLY DEPLOYING; NOT RUN |
| Manual PROD dispatch | `.github/workflows/prod.yml` `workflow_dispatch` | Requires `confirm=deploy` and main; creates a restore point, runs `prisma migrate deploy` against production, then promotes Vercel. | PRODUCTION-CHANGING; NOT AUTHORIZED |
| `stage-web.yml` | `.github/workflows/stage-web.yml` `workflow_call`/manual dispatch | Reusable web validation/build stage. Its CI path is intended to use disposable PostgreSQL, but caller and secret routing must be checked in the GitHub run. | SAFE ONLY WITH ISOLATED CALLER/ENV |
| `stage-flutter.yml` | `.github/workflows/stage-flutter.yml` `workflow_call` | Flutter analysis/tests/build; no production deployment evidence in the local file. | VALIDATION-ONLY WHEN CALLED SAFELY |
| Android APK dispatch | `.github/workflows/android-apk.yml` `workflow_dispatch` | Builds an APK artifact. It does not provide physical-device evidence. | NON-PRODUCTION BUILD; NOT RUN |
| Vercel automatic deploy | `apps/web/vercel.json`, `docs/deploy.md` | Repository documentation says automatic Vercel deploys are disabled and production is promoted by PROD. Provider dashboard state is not locally provable. | UNKNOWN PROVIDER STATE |

## Branch and remote evidence

(22 Nov; now superseded: production runs `b9f467b`, see release-readiness.md.) Local HEAD was `c967b0a5559b799ede8920360a428d4aa9127593`; the local upstream is
`origin/feat/sarvam-maya-core` at the same commit. No pull was needed. This does
not prove the GitHub `main` branch or workflow enabled state without a fresh
read-only GitHub API comparison.

The current worktree has uncommitted finance changes. Publishing them would be
a separate authorization event and could activate a push-triggered workflow.

## Safe conclusion

No branch or workflow is proven safe for publishing this worktree. The only
permitted next validation is a separately authorized GitHub Actions run whose
database, Vercel project, and secrets are demonstrably isolated from production.
