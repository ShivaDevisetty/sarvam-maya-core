---
name: investigate
description: Systematic root-cause debugging by hypothesis testing. Use when something is broken, erroring, or behaving unexpectedly and the cause isn't obvious.
---

# Investigate

Find the root cause before fixing. Do not patch symptoms.

## Steps

1. **Reproduce.** Capture the exact failing route, account (Administrator/Admin_Backup), input, and error output. Check `docker compose logs app` / the dev server output / browser console as relevant. If it can't be reproduced, say so and gather more evidence.
2. **Form 1-3 hypotheses**, most likely first. For each, name the cheapest check that would disprove it (a log line, a query, a type check, reading one file).
3. **Test hypotheses one at a time.** Read the owning file, API route, schema model, or migration. Don't change code to "see what happens" unless the change is the test itself, and revert it if the hypothesis is wrong.
4. **State the root cause** with evidence (file:line, log output, query result).
5. **Fix minimally** at the root cause. Keep the fix surgical and scoped to the affected module.
6. **Verify:** re-run the original reproduction, then the narrowest relevant validation (`npm run build` in `apps/web/`, `npx prisma validate`, or the route in the running app). Report honestly if anything remains unverified.

## Common suspects in this repo

- Prisma client out of date after a schema change → `npx prisma generate`; migration not applied → `npx prisma migrate deploy`.
- Missing `isAdmin(role)` check or wrong data owner (`dataOwnerOf`): both accounts are ADMIN and share the main admin's data, so a 403 or missing records point at the session or the owner scoping.
- Env vars missing from `.env` (compare with `.env.example`) or not passed through `docker-compose.yml`.
- Hydration mismatch from locale/time-dependent rendering in a client component.

## Output

Root cause, evidence, the fix, and how it was verified. If several fixes are possible, recommend one.
