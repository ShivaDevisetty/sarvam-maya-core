# 0009. Two environments, DEV and PROD, with staged pipelines

- Status: accepted
- Date: 2026-10-25

## Context

Every push to `main` went live at once: Vercel's GitHub integration deployed it, and one long CI job ran beside it,
not before it. The owner wanted changes tried somewhere first, and the workflows organised into clear stages.

## Decision

- **DEV** is a Vercel preview of `feat/sarvam-maya-core`, https://sarvam-maya-core-dev.vercel.app, on its own Neon branch `dev`. The
  **DEV pipeline** (`.github/workflows/dev.yml`) runs on that branch and on pull requests, in stages: Changes, then
  Web (Checks, then Build & test, `stage-web.yml`) and Flutter (`stage-flutter.yml`) as needed, then DEV.
- **PROD** is the live site. Vercel no longer deploys `main` by itself (`apps/web/vercel.json`
  `git.deploymentEnabled = false`). The **PROD pipeline** (`.github/workflows/prod.yml`) is the only way it
  changes: by hand, from `main`, typed "deploy" to confirm, then the web stages, `prisma migrate deploy` on Neon and a
  Vercel production deploy. Its secrets live in the GitHub environment PROD, which accepts only `main`.

## Alternatives considered

- Keep auto-deploying `main` and only add the pipelines: the live site would still change before anything is tried.
- Previews on the production database: testing in DEV would change real data.
- GitHub required reviewers on PROD: not available for private repos on the free plan; the disabled workflow, the
  main-only branch rule and the typed confirmation do that job.

## Consequences

- Pushing to `main` no longer changes the live site. Shipping means: push to `feat/sarvam-maya-core` (DEV), check the
  preview, move `main` to it, then run the PROD pipeline.
- Migrations reach Neon from the pipeline, in order, right before the deploy that needs them.
- The pipeline needs, in the PROD environment, secrets `DATABASE_URL`, `DIRECT_URL` and `VERCEL_TOKEN` (the
  variables `VERCEL_ORG_ID` and `VERCEL_PROJECT_ID` are set). Previews need the Neon `dev` branch's strings in
  Vercel's Preview environment (docs/deploy.md).

## Updates

- **2026-10-26:** the PROD pipeline was enabled, and it is how the site goes live.
- **2026-10-27:** Vercel's automatic deploys were turned off for every branch (`git.deploymentEnabled: false`), because previews filled the free function storage.
- **2026-10-30:** nothing runs locally. DEV is https://sarvam-maya-core-dev.vercel.app: the DEV pipeline migrates the Neon `dev` branch, deploys a preview and keeps the newest three. Its setup is in `docs/deploy.md` §3a.
- **2026-10-31:** the separation is enforced, not just documented. `dev-db-guard.mjs` stops the DEV pipeline if GitHub's DEV secrets or Vercel's Preview variables point at production's Neon endpoint, and PROD refuses a commit with no passing DEV run. Every logic check now runs in Stage 1, which until then ran only the colour checks.
