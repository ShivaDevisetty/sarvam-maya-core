# Personal Dashboard Copilot Instructions

Use these principles for every change in this repository.

## Think Before Coding

- Inspect the nearest owning file, symbol, API route, schema model, or failing behavior before editing.
- State the local hypothesis, relevant assumptions, and the cheapest check that could disprove it.
- Ask for clarification when the request has materially different interpretations. Do not silently choose a large architectural direction.
- Prefer existing patterns over introducing a new framework, service, storage layer, or abstraction.

## Simplicity First

- Make the smallest complete change that satisfies the request.
- Do not add speculative features, abstractions, dependencies, or configuration.
- Keep UI components focused and reuse existing Tailwind, Framer Motion, lucide-react, Prisma, and NextAuth patterns.
- Keep the hosting free: Vercel Hobby, Neon free, Google Drive, Bitwarden free (see `docs/deploy.md`). No paid services.

## Surgical Changes

- Do not modify unrelated files, APIs, schemas, permissions, or authentication behavior.
- Preserve user changes already present in the worktree.
- Use the existing Prisma singleton at `apps/web/src/lib/prisma.ts`.
- Server API routes must authenticate with `getServerSession(authOptions)` and enforce `canAccessModule` before database access.
- Scope user-owned records to the authenticated user ID.
- Passwords live only in Bitwarden. Never add password data to Prisma models or API responses.
- Preserve the existing `apps/web/src/app/(dashboard)` routing structure and sidebar permission behavior.
- Do not commit `.env`, SSH keys, `node_modules`, `.next`, or local storage data.

## Goal-Driven Execution

- Define a concrete success condition before editing.
- After the first substantive edit, run the narrowest available validation immediately.
- For TypeScript/React changes, use diagnostics and then `npm run build` from `apps/web` when practical.
- For Prisma changes, run `npx prisma validate` and `npx prisma generate`; run migrations only when the task requires a schema change.
- For Docker changes, run `docker compose config` and verify the affected service or route.
- Recheck the actual runtime route after restarting Docker when a change affects the container.
- Report failures honestly, including unrelated pre-existing failures and environment limitations.

## Project Conventions

- Application code lives in `apps/web/`.
- Next.js uses the App Router, TypeScript, Tailwind CSS, Framer Motion, lucide-react, Prisma, PostgreSQL, and NextAuth.
- Use existing theme utilities such as `bg-accent`, `bg-surface`, `bg-surface-muted`, `rounded-card`, and the pastel tint tokens.
- Use shared motion variants from `apps/web/src/lib/motion.ts` when adding animated module pages.
- Keep module APIs under `apps/web/src/app/api/<module>/` and pages under `apps/web/src/app/(dashboard)/<module>/`.
- Write actions should validate input, enforce write permission, scope ownership, and record an activity log when the surrounding module pattern does so.
- Prefer deterministic server/client rendering. Avoid locale- or time-dependent output in SSR client components unless it uses an explicit stable locale/time zone or is rendered after mount.

## Working Style

- Keep diffs reviewable and avoid drive-by formatting.
- Remove only imports or code made unused by the current change.
- Use descriptive names and concise comments only when the code is otherwise difficult to follow.
- Finish implementation, focused validation, and runtime verification in the same task when feasible.
