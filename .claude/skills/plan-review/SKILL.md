---
name: plan-review
description: Plan a non-trivial change (new module, schema change, auth/permission change, 3+ files) before writing code. Use before building anything larger than a small fix.
---

# Plan Review

Produce a short plan for the requested change and pressure-test it before any code is written. Do not edit files in this skill.

## Steps

1. **Restate the goal** in one or two sentences. If the request has materially different interpretations, ask the user (AskUserQuestion) instead of guessing.
2. **Search before building.** Find existing modules, components, routes, and Prisma models that overlap. List what can be reused.
3. **Pick a scope mode** and say which: Expand, Hold (default), or Reduce. Justify if not Hold.
4. **Lay out the design:**
   - Files to add/change (pages under `app/src/app/(dashboard)/<module>/`, APIs under `app/src/app/api/<module>/`).
   - Data flow: client → API route → Prisma → response. Note any schema change and its migration.
   - Auth/permissions: which module key for `canAccessModule`, read vs write, ownership scoping by user ID.
   - Pi impact: memory/CPU cost on a Raspberry Pi 5 (8GB), any new service or dependency (avoid; must be free and self-hostable).
5. **Edge cases and failure modes:** empty state, validation errors, unauthorized user, User1 with no permission, concurrent edits, SSR/hydration determinism.
6. **Verification plan:** the exact commands and manual route checks that prove it works (`npx prisma validate`, `npm run build`, which pages/routes to load, which role to log in as).
7. **Open questions / risks**, most important first.

## Output

A compact plan under those headings, ending with a recommendation. Then ask the user to approve or adjust before building.
