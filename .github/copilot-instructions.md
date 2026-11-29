# Personal Dashboard Copilot Instructions

Use these principles for every change in this repository. [`CLAUDE.md`](../CLAUDE.md) holds the full project rules for every AI assistant, not only Claude; read it first, and if anything here disagrees with it, CLAUDE.md wins.

## Think Before Coding

- Inspect the nearest owning file, symbol, API route, schema model, or failing behavior before editing.
- State the local hypothesis, relevant assumptions, and the cheapest check that could disprove it.
- Ask for clarification when the request has materially different interpretations. Do not silently choose a large architectural direction.
- Prefer existing patterns over introducing a new framework, service, storage layer, or abstraction.

## Simplicity First

- Make the smallest complete change that satisfies the request.
- Do not add speculative features, abstractions, dependencies, or configuration.
- Keep UI components focused and reuse existing Tailwind, Framer Motion, Prisma, and NextAuth patterns. Icons render through `<AppIcon>` (`apps/web/src/components/icons/`).
- Keep the hosting free: Vercel Hobby, Neon free, Google Drive, Native Vault (see `docs/deploy.md`). No paid services.

## Surgical Changes

- Do not modify unrelated files, APIs, schemas, permissions, or authentication behavior.
- Preserve user changes already present in the worktree.
- Use the existing Prisma singleton at `apps/web/src/lib/prisma.ts`.
- Server API routes must authenticate with `getServerSession(authOptions)` and check `isAdmin(role)` (`isAuthorizedUser(role)` on Budget and Fitness, which admits invited members) before database access. The exceptions (`/api/cron/*` with `CRON_SECRET`, `/api/auth/register`, `/api/recover`, `POST /api/errors`, the calendar feed, and the routes members reach) are listed in CLAUDE.md › Security.
- Scope records to the data owner, `dataOwnerOf(session user id)`; per-account settings use the signed-in account's own id.
- Credentials in the native Vault are AES-256-GCM encrypted in `VaultItem` with strict session authentication; never expose raw master keys or unencrypted passwords.
- Preserve the existing `apps/web/src/app/(dashboard)` routing structure.
- Do not commit `.env`, SSH keys (`exit`, `exit.pub`), `node_modules`, `.next`, `.vercel`, `graphify-out/`, or local storage data.
- Commit or push only when asked. The live site changes only through the PROD pipeline (`.github/workflows/prod.yml`, run by hand from `main`); pushing `main` never deploys. The DEV pipeline (`dev.yml`) runs on pushes to `feat/sarvam-maya-core`.

## Goal-Driven Execution

- Define a concrete success condition before editing.
- After the first substantive edit, run the narrowest available validation immediately.
- For TypeScript/React changes, use diagnostics and then `npm run build` from `apps/web` when practical.
- For Prisma changes, run `npx prisma validate` and `npx prisma generate`; run migrations only when the task requires a schema change.
- Nothing runs locally. Recheck the actual route in CI's non-deploying **Web stages** workflow (`stage-web.yml`); the DEV pipeline is disabled since 2026-11-07 (CLAUDE.md › Pipelines).
- Report failures honestly, including unrelated pre-existing failures and environment limitations.

## Project Conventions

- Application code lives in `apps/web/`.
- Next.js uses the App Router, TypeScript, Tailwind CSS, Framer Motion, lucide-react, Prisma, PostgreSQL, and NextAuth.
- Style is Sarvix (ADR 0024, `DESIGN.md`): colours only from the scheme tokens (`accent`, `on-accent`, `container`, `on-container`, `surface`, `surface-muted`, `fg`, `muted`, `line`, `income`, `expense`, `sb-*`), no purple/indigo literals outside `apps/web/src/theme/` (`npm run check:colors`, `npm run check:palettes`), the Metropolis font, and `<PageHeader>` at the top of every page.
- Money, numbers and dates follow the account's display settings: `formatMoney`, `percent()`, `dateLocale()`/`hour12()` and `useDisplay()` (`apps/web/src/lib/display.ts`, `displayState.ts`). Never hard-code a display locale.
- Money → Budget is native (ADR 0019): `components/expenses/BudgetShell.tsx` on the Expense*, Subscription, Bill and Loan tables; `/expenses` only redirects there.
- Use shared motion variants from `apps/web/src/lib/motion.ts` when adding animated module pages.
- Keep module APIs under `apps/web/src/app/api/<module>/` and pages under `apps/web/src/app/(dashboard)/<module>/`.
- Write actions should validate input, check `isAdmin`, scope to the data owner, and record an activity log when the surrounding module pattern does so.
- Prefer deterministic server/client rendering. Avoid locale- or time-dependent output in SSR client components unless it uses an explicit stable locale/time zone or is rendered after mount.

## Working Style

- Keep diffs reviewable and avoid drive-by formatting.
- Remove only imports or code made unused by the current change.
- Use descriptive names and concise comments only when the code is otherwise difficult to follow.
- Finish implementation, focused validation, and runtime verification in the same task when feasible.
