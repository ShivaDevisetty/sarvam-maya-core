# Change checklist

> Status: Active · Last verified: 2026-11-28 · Applies to: every change, by a person or an AI agent

One page to go through before calling a change done. The rules behind each line are in [CLAUDE.md](../CLAUDE.md); what
proves each module works is in [test-plan.md](test-plan.md). Tick what applies; say which lines didn't apply and why.

## Before

- [ ] Read `docs/pending.md`, and checked the evidence (runs, commits, secret dates) before asking anyone for a step
      ([CLAUDE.md › Continuity](../CLAUDE.md)).
- [ ] The request is in scope for [prd.md](prd.md), and no [ADR](README.md#decisions) is contradicted.
- [ ] `git status` checked; other uncommitted work is left as it is. No stash, reset or force-push.
- [ ] Non-trivial work (a new module, schema, auth, more than about three files) has a plan (`/plan-review`).
- [ ] No new dependency, service or paid tier without the owner's approval and a licence check
      ([CLAUDE.md › Dependencies](../CLAUDE.md)).

## While building

- [ ] API routes check the session and role before any database access, and scope rows to `dataOwnerOf`.
- [ ] Input is validated on the server; nothing from the request goes to Prisma unchecked.
- [ ] UI uses scheme tokens, `AppIcon`, `PageHeader`, and the display settings for numbers and dates ([DESIGN.md](../DESIGN.md)).
- [ ] Works inside Vercel Hobby and Neon free limits (4.5 MB bodies, 300 s, no disk, no background process).
- [ ] A changed page the browser tests drive has its tests updated in the same change (`apps/web/e2e`).

## Checks (on the laptop; no local server or database)

- [ ] `npx tsc --noEmit` in `apps/web` (CI adds `--noUnusedLocals --noUnusedParameters`).
- [ ] `npm run check:all`: every logic check, the same list as CI.
- [ ] `npm run build` when pages, routes or config changed.
- [ ] Schema changed: `npx prisma validate`, `npx prisma generate`, and a new migration made with `prisma migrate diff`.
- [ ] Flutter changed: `flutter analyze` and `flutter test` in `apps/mobile`.

## Reviews

- [ ] The review skills the change needs were run and recorded with `.claude/scripts/review-log.mjs`
      (UI: `/design-review`; routes and models: `/module-audit`; general: `/code-review`; see the Review line in CLAUDE.md).
- [ ] Data isolation: a route members reach, or any auth change, gets `/access-audit`.
- [ ] Accessibility: controls have names, focus shows, nothing depends on colour alone (`/accessibility`).
- [ ] Docs and prose that changed went through `/humanizer`.
- [ ] Review logs were never edited by hand.

## Database and browser tests (CI only)

- [ ] Pushed to `feat/sarvam-maya-core` only (with the owner's go-ahead), and ran **Web stages** by hand with `screens` on
      (`.github/workflows/stage-web.yml`). It deploys nothing.
- [ ] Both stages passed; the screenshots of the changed pages were looked at, phone and laptop.

## Docs

- [ ] `docs/pending.md` updated when a task's state changed, with run links and commits.
- [ ] Changed services, env vars, crons or limits: `docs/deploy.md` and `.env.example` too.
- [ ] A lasting decision: a new ADR from `docs/adr/0000-template.md`, added to the [decision index](README.md#decisions).

## Release (only with the owner's say-so)

- [ ] `docs/pending.md` section A has nothing due that blocks a release; the release P0s are closed.
- [ ] `main` fast-forwarded (no force), then `prod.yml` from `main`. Named as a feature release, credential redeploy or
      validation run.
- [ ] Rollback ready: the previous deployment to promote back, and PROD's Neon restore point
      ([deploy.md §3c](deploy.md#3c-roll-back-and-change-the-encryption-key)).
- [ ] After it: Monitor passes, signed-out API calls are refused, and the changed pages work signed in.
