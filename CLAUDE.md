# sarvam-maya-core

Before starting work, read docs/pending.md and tell me about any section A item due within 14 days.

Personal dashboard: Next.js 15 App Router + TypeScript + Tailwind, Prisma 5 + PostgreSQL, NextAuth v4. Hosted on Vercel Hobby with Neon Postgres, each account's own Google Drive for files (ADR 0011; Cloudflare R2 only still serves older Fitness files, read-only) and a native CyberArk-style Vault for passwords. Code lives in `apps/web/`. Setup: `README.md`, `docs/deploy.md`.

**Tradeoff:** bias toward caution over speed. For trivial tasks, use judgment.

## Commands (run in `apps/web/` unless noted)

| Task | Command |
|---|---|
| DEV site | https://sarvam-maya-core-dev.vercel.app: suspended with the DEV pipeline and every Preview deployment for the prototype phase (owner, 2026-12-02; `docs/deploy.md` §3a), behind Vercel Authentication; it comes back only with the owner's approval. Validate a branch with the non-deploying **Web stages** workflow (`stage-web.yml`, `screens` on). There is no local stack |
| Type-check | `npx tsc --noEmit`. CI adds `--noUnusedLocals --noUnusedParameters` and has pre-existing failures: save that output before editing and compare after |
| Build | `npm run build` (runs `prisma generate` first) |
| Schema | `npx prisma validate`, `npx prisma generate`. New migration without a database: `npx prisma migrate diff --from-schema-datamodel <copy of old schema> --to-schema-datamodel prisma/schema.prisma --script > prisma/migrations/<timestamp>_<name>/migration.sql` |
| All logic checks | `npm run check:all`: every check below in CI's order (`scripts/check-all.mjs`, which CI's Checks stage runs too). The pre-push hook runs it and refuses the push if anything fails (install it once per clone with `npm run hooks:install`); never push with `--no-verify` |
| Logic checks (no DB) | `npm run check:<env\|tokens\|errorlog\|credits\|deps\|depgate\|rotate\|branches\|migrations\|storage\|exports\|ratelimit\|filecontent\|csp\|importprefs\|content\|account\|calendar\|quickadd\|scan\|photoframe\|buddy\|identity\|vcard\|taskdates\|fitness\|notes\|categories\|categoryrules\|categorylook\|csv\|origin\|presets\|reconcile\|biomarkers\|more\|looks\|display\|sidebar\|mobilenav\|motion\|motionstate\|rtl\|vault\|webauthn\|push\|reminders\|geocache\|quotas\|invites\|currency\|brandlogos\|statement\|support\|search\|homelayout\|palettes\|colors\|skills\|reference>` (`skills`: the Codex copies in `.agents/skills` match `.claude/skills`; `reference`: the sarvix-reference-design skill's safety checks) |
| Browser tests | `npm run e2e` (Playwright, `apps/web/e2e`): CI's Stage 2 runs them against its own app and throwaway database, never locally. A change to a page they drive (labels, button names, the flows in `docs/test-plan.md`) updates them in the same task |
| Unused code (report only) | `npm run knip`: unused files, exports and dependencies as candidates (`knip.json`); never deletes and never fails. Verify each finding (dynamic imports, workflows, scripts) before removing anything |
| Security audit (manual) | GitHub > Actions > **OWASP compliance scan** (`security-audit.yml`): *quick* (dependencies and logic checks) or *full* (plus Web stages). Never part of PROD; run *full* on the exact release commit before a release touching the Vault, My IDs, sign-in or access control (`docs/deploy.md` §3a) |
| Against a test site | `AUDIT_URL=<site> npm run check:storage-api` and `audit:ui` need a non-production site, and the prototype phase has none: Web stages runs the same checks against its own app ("Smoke test as the admin", "Data & Storage API checks" in `.github/workflows/stage-web.yml`). Never point them at production |

Known traps:
- The VS Code Prisma extension applies Prisma 7 rules and flags `url`/`directUrl`. The project is on Prisma 5: trust `npx prisma validate`.
- Next.js `route.ts` files may export only HTTP handlers and route config (`runtime`, `maxDuration`, ...). Shared constants go in `lib/`.
- `*.check.ts` scripts run under plain ts-node: relative imports only, no `@/` alias, so keep checked logic in files without `@/` imports (e.g. `lib/admins.ts`).

## Where things are

- Auth, roles, data owner, sign-in rate limit: `src/lib/auth.ts`, `src/lib/admins.ts`; Data & Storage guard: `src/lib/storage/guard.ts`
- Files: `src/lib/storage/backends.ts` (Drive or local), `googleDrive.ts`, `src/lib/uploadClient.ts` (browser uploads), `src/lib/fileStore.ts`, `src/lib/moduleDocs.ts` (module files claimed by id), `src/lib/storage.ts` (R2, read-only)
- Error log: `src/lib/errorLog.ts` (what's kept), `errorLogServer.ts`, `POST /api/errors`, `src/instrumentation.ts`, Settings › System Telemetry (`docs/data-storage.md`)
- Prisma singleton `src/lib/prisma.ts`; encryption `src/lib/fieldCrypto.ts`; daily cron `src/app/api/cron/daily-runner` (jobs in `src/lib/cron.ts`)
- UI: `src/components/ui/`, `src/components/icons/` (`AppIcon`), `src/lib/motion.ts`, `src/theme/palettes.ts`, `src/app/globals.css`, sidebar list `src/components/sidebar/nav-config.ts`
- Logos: Brand Kit V3.2 only, unchanged or resized, never redrawn (hidden S in the mark, X only in the wordmark). `docs/brand/v3.2/INDEX.md` says which kit file goes where and keeps the kit files not used yet; startup motion layers come from `scripts/make-logo-layers.mjs` (ADR 0031)
- Docs: `DESIGN.md` (design system); in `docs/`: `prd.md` (who uses what, and what's out of scope: check it before adding a feature), `test-plan.md` (what proves each module works; update it when a flow or check changes), `ai-reference.md` (per-module notes), `data-storage.md`, `deploy.md`, `adr/` (index: `docs/README.md`)

## Target platform: Vercel Hobby + Neon + Google Drive

The app is on the public internet and runs as serverless functions. Before adding anything, ask "does this work on Vercel's free plan?"

- **Nothing runs locally:** no Docker, local Postgres or local dev server, by anyone. Changes are tested by CI's Web stages on a throwaway Postgres on GitHub's servers (build, browser tests, smoke and storage checks, screenshots), so test users never reach Neon, and go live only through the PROD pipeline. The prototype phase has no DEV site, DEV deployment or DEV infrastructure (`docs/deploy.md` §3a). Type-checks, `check:*` scripts and `npm run build` need no database and may run on the laptop.
- **No lasting disk or process:** don't write files to disk, and don't add in-process timers or background queues. Files go through `lib/storage/backends.ts`. Timed work is the once-a-day Vercel cron or a GitHub Actions schedule.
- **Function limits:** at most 4.5 MB per request or response body (uploads go browser → Drive; large responses stream) and 300 s per function. Say how a new feature stays inside both.
- **Free tiers only:** Vercel Hobby (personal, non-commercial), Neon free (pauses when idle, monthly compute allowance), Google Drive, Cloudflare R2 free. No paid services. Say what a new feature costs against them.
- **No hard-coded hosts:** no `localhost` URLs, Windows paths or fixed ports. Config goes through env vars listed in `.env.example`.
- **Keep it in sync:** a change to services, env vars, data locations, cron jobs or limits also updates `docs/deploy.md` and `.env.example` in the same task.
- **State outside git** (Neon data, Drive files, Vercel and GitHub secrets) doesn't move with `git clone`; `docs/deploy.md` says how each is kept and backed up.
- **Schema changes** reach Neon only by running `prisma migrate deploy` against it on purpose, never from a Vercel build.

## 1. Think before coding

**Don't assume. Don't hide confusion. Surface tradeoffs.**

- State your assumptions and the cheapest check that could disprove them. If uncertain, ask.
- If a request has materially different interpretations, present them; don't pick one silently, least of all a large architectural direction.
- If a simpler approach exists, say so. Push back when warranted.
- Search before building: `graphify query "<question>"` first (see Tools), then read the owning file, route or model. Extend an existing module, component or model rather than adding a parallel one.

## 2. Simplicity first

**Minimum code that solves the problem. Nothing speculative.**

- No features, abstractions, dependencies, config or "flexibility" beyond what was asked; no abstraction for single-use code.
- No error handling for impossible scenarios. Do validate at trust boundaries (request bodies, uploads, Drive and OAuth responses).
- Reuse the existing Tailwind, Framer Motion, Solar icons (through `AppIcon` / `SarvixIcon`), Prisma and NextAuth patterns.
- If 200 lines could be 50, rewrite it. Would a senior engineer call it overcomplicated? Then simplify.

## 3. Surgical changes

**Touch only what you must. Clean up only your own mess.**

- Every changed line should trace directly to the request.
- Don't "improve" adjacent code, comments or formatting, or touch unrelated files, APIs, schemas or auth behavior. Match the surrounding style.
- The worktree often has uncommitted work. Preserve it; never revert or reformat what you didn't change.
- Remove imports and code that your change made unused. Mention pre-existing dead code; don't delete it.

## 4. Goal-driven execution

**Define success criteria. Loop until verified.**

- Turn the task into a check: "fix the bug" → reproduce it first (a failing assert in the module's `*.check.ts`, or a case in CI's smoke test, `scripts/support-smoke.mjs`), then make it pass. New logic with branches gets an assert in a `*.check.ts` script; no test framework.
- For multi-step work, write the plan as `step → verify: check`, and run the narrowest check right after the first substantive edit.
- TypeScript: diagnostics, then `npm run build`. Prisma: validate + generate. UI: Web stages' browser tests and screenshots (`screens` on).
- Report honestly, including pre-existing failures and environment limits. Never claim a check passed that you didn't run.

## Workflow

Think → Plan → Build → Review → Test → Ship. Scale the ceremony to the task; a typo fix goes straight to Build.

- **Plan non-trivial work first** (new module, schema change, auth change, more than ~3 files): scope, data flow, edge cases, verification. Use `/plan-review`. Scope mode *Hold* (exactly the request) unless the user picks *Expand* or *Reduce*.
- **Gate each phase:** plan approved → it builds → checks pass → audit clean (modules and API routes) → ship.
- **Record lasting decisions** (new service, schema shape, auth model, storage location) as an ADR in `docs/adr/` from `0000-template.md`. Check existing ADRs before contradicting one.
- **Debug by hypothesis:** reproduce, hypothesize, test, fix the root cause (`/investigate`). Debugging one module, don't edit files outside it.
- **Review:** `/module-audit` for any new or changed module, API route or migration; `/code-review` for general bugs. UI changes get `/design-review` and `/break-ui`, plus `/review-animations` when anything moves. Read-only audits that report, record and wait for approval: `/access-audit` (can one account reach another's data? before releases touching API routes or auth), `/resilience-audit` (failures, partial writes, duplicates, orphans; for migrations and multi-step writes), `/contract-audit` (web and Flutter clients vs the routes, and configuration). `check:deps` fails CI on an unreviewed high or critical npm advisory (`apps/web/audit-allowlist.json`). Before a release, `/production-audit`; for accessibility, Core Web Vitals, performance and the installed app, `/web-quality-audit` (with `accessibility`, `core-web-vitals`, `performance`, `best-practices`; Lighthouse through chrome-devtools against the DEV site only, never `npx lighthouse` or a global install); for a full one-off security audit, `/security-audit` (read-only, beside `/access-audit`); for docs and other prose, `/humanizer`; for Neon work, the `neon` and `neon-postgres` skills. `.claude/skills-registry.json` maps paths and prompts to these skills (`/route` previews it). After each review skill, record it: `node .claude/scripts/review-log.mjs --skill <name> --files <a,b> --findings <n> --worst <none|low|medium|high|critical> --resolved <yes|no>` (or `--skip "<reason>"` when the user waives one). A review by an agent (the security-reviewer, say) is recorded too, under its own name (`--skill security-review`), and `--at <commit>` records one about files as they were; the Stop hook and CI's `check:reviews` refuse changed UI, module/API or migration files without a record (a record counts only when its skill was really run: the Skill hook logs each run in `.claude/skill-runs/` and `review-log.mjs` marks the record `skill` or `manual` itself; manual records are listed in the job summary, never counted; the agent can't edit either log), and PROD's Guard refuses a release while the latest review of a file being released has an unresolved finding of medium or worse. On request, the reviewer agents in `.claude/agents/` (`security-`, `database-`, `typescript-`, `react-`, `flutter-reviewer`, `silent-failure-hunter`, `performance-optimizer`; from ECC, MIT: `.claude/ECC-LICENSE.txt`).
- **Pipelines** (ADR 0009, `docs/deploy.md` §3a; since 2026-11-07 DEV is dropped and every release runs through PROD's gates: reviews, data-losing migrations need `approve_destructive`, Checks → Build & test → staged build → a Neon restore point → migrate → promote; rollback in §3c): **DEV** (`.github/workflows/dev.yml`) is disabled for the prototype phase (owner, 2026-12-02): no DEV site, deployment or infrastructure, PROD's Release keeps every Vercel Preview behind Vercel Authentication, and no release restores DEV; bringing it back needs the owner's separate approval. **Web stages** (`stage-web.yml`, by hand on any branch, and inside PROD and the OWASP scan) is the check before a release: web Checks, then Build & test (fresh migrate + seed, build, smoke test of every page and API, storage API checks). **PROD** (`prod.yml`) is the only way the live site changes: by hand from `main`, migrate Neon, deploy; Vercel doesn't deploy any branch by itself. Pushing `main` never changes the live site. Adding or renaming a route, changing seeded users or a script means updating the smoke test in the same task.
- **Ship deliberately** with `/ship`. Never commit, push or open a PR unless asked.
- **Destructive actions:** confirm before `rm -rf`, `DROP`/`TRUNCATE`, `prisma migrate reset`, `git reset --hard`, force-push, or anything run against Neon or Drive.

## Continuity: check before asking

The owner shouldn't have to confirm work twice. Before asking for any manual action, or starting a workflow:

- **Look first:** the conversation, `docs/pending.md`, `gh run list` for the workflow, `git log`, and configuration evidence (`gh secret list` and `gh secret list --env PROD` give each secret's last update; variable names and dates, never values). Decide whether the task is done, in progress, failed or still pending, and say which evidence decided it.
- **Don't repeat:** no step that's already done, no second run of a workflow that's queued or running, and never cancel or restart one without the owner's say-so.
- **Credentials:** never ask for a password, key or secret to be changed again unless a verified exposure or misconfiguration calls for it, and name that evidence when you ask.
- **One status record:** `docs/pending.md`. Update it when a task's state changes, with its run links and commits, so the next session starts from it.
- **Name the kind of PROD run:** a *credential redeploy* (`prod.yml` from `main` with the same app code, to pick up new secrets), a *validation workflow* (Monitor, backup, restore test, Web stages: nothing deploys), or a *feature release* (new app code reaches the live site). Say which before starting one, and in the report.

## Project rules

**Security (non-negotiable)**
- API routes call `getServerSession(authOptions)` and check `isAdmin(role)` before any DB access; Budget (`/api/expenses/*`, `/api/budget/*`, `/api/finance/*` (Cashflow's planning, remittances and rate targets), and `/api/banking/loans` and `/api/banking/cashflow` with its payments, the Banking sections members reach: `MEMBER_SECTIONS` in `lib/bankingServer.ts`) and Fitness routes (and `/api/notifications`, `/api/support`, `/api/user/password`, `/api/user/device`, `/api/user/sign-out-everywhere`, `/api/account` (an account's own profile and preferences, ADR 0028), `/api/profile/journey`, `/api/logos`, `/api/logos/search`, `/api/search`, `/api/preferences/home`, `/api/preferences/shortcuts` (favorites and recent pages, ADR 0029)) use `isAuthorizedUser(role)`, which also admits invited members, on their own data. A member's pages are listed in `lib/admins.ts` (`memberCanOpen`). The exceptions are `/api/cron/*`, which checks `Authorization: Bearer <CRON_SECRET>` in constant time and refuses everyone when `CRON_SECRET` is unset, and the two ways in for people who can't sign in: `/api/auth/register` (a valid invite) and `/api/recover` (the `ADMIN_RECOVERY_KEY`, compared in constant time and rate limited; refuses everyone when unset). `POST /api/errors` (error reports, `lib/errorLog.ts`) is open to signed-out pages too, and bounded instead: JSON only, 8 KB, rate limited, scrubbed on the server. `GET /api/calendar/feed/<token>.ics` (Calendar's private feed for Google Calendar and iPhones, ADR 0022) has no session: the 32-character random token is the key, found only by its SHA-256, and any wrong, old or turned-off link, or an account that's no longer an active admin, gets the same 404.
- One `ADMIN`, the seeded account, and at most 15 accounts in all (ADR 0010, `lib/invitesCore.ts`); every sign-up takes `MEMBER`. Every request re-reads the account's role, status and `sessionVersion` in `lib/auth.ts`, so a cookie can't outlive a deactivation or revoke.
- Scope records to the data owner, `dataOwnerOf(session user id)`. Access checks and per-account things (profile, password, preferences) use the signed-in account's own id.
- Passwords and credentials live in the native Vault module (`/vault`). New entries are sealed in the browser with a vault key that only the master password, the recovery key or a passkey opens (ADR 0014, `lib/vault/crypto.ts`); the master password never goes to the server, which gets an unlock proof and sealed values. Older entries are still sealed on the server with `lib/fieldCrypto.ts` until the owner runs ADR 0014's move (release 2a, `/api/vault/move`), so don't call the whole Vault zero-knowledge yet (release 2b). A server-sealed password reaches the browser only through a route that checks the view password, or the move's master-password proof; list and detail responses never carry one. Plaintext secrets are never stored in database columns. No credential, private key or `"use server"` function that returns secrets in the code: seeded passwords stay out of production builds and out of the login page. Secrets the app holds (Drive token, locked Banking fields) are encrypted with `lib/fieldCrypto.ts` and never sent to the page.
- Never commit `.env`, SSH keys (`exit`, `exit.pub`), `node_modules`, `.next`, `.vercel`, `graphify-out/` or `storage/` data.

**Invariants** (each has a check; don't weaken one without saying so)
- **No test reaches production.** CI's tests run on a throwaway Postgres. While DEV is disabled (the prototype phase), PROD's own Checks and Build & test are the gate. If the owner brings DEV back, `apps/web/scripts/dev-db-guard.mjs` stops its pipeline when `DATABASE_URL` or `DIRECT_URL`, on GitHub or in Vercel's Preview settings, point at production's endpoint, and PROD again requires a passing DEV run.
- **Category separation.** In the CSV importer, money out offers only spending categories and money in only income ones (`categoriesFor`, `firstAllowed` in `lib/statementCsv.ts`). A row's pick survives preview changes and is passed over if the row flips type. Nothing is sent while a row's category is the wrong type, and `/api/expenses/batch` refuses it again.
- **View-layer isolation.** The role comes from the server: the layout or a server page passes `role` down as a prop (`Sidebar`, `CommandPalette`, `QuickAddFab`, `ChangePasswordCard`). No `useSession()` or auth fetch to learn a role. Admin-only UI (Vault notice, user tables, capacity pill, Settings) is left out of a member's HTML, not hidden; lists of links go through `roleCanOpen` in `lib/admins.ts`. This is about what a member sees: API routes still check the role themselves.

**Dependencies and provenance**
- The manifests and lockfiles (`apps/web/package.json` and `package-lock.json`, `apps/mobile/pubspec.yaml` and `pubspec.lock`) are the dependency record; Credits (`apps/web/src/data/credits.json`, checked by `check:credits`) is the licence record. A new npm or Flutter package, service, skill or asset set needs a reason, a licence check and, when it isn't free and keyless or adds a native SDK, the owner's approval. Prefer what's installed.
- Record which AI model or tool did a piece of work only where it's verifiable (a commit, a review record, a session); never guess who wrote existing code. The review evidence (`.claude/review-log/`, written only by `review-log.mjs` after a real skill run) is what counts, not the model's name.

**Structure**
- Pages in `apps/web/src/app/(dashboard)/<module>/`, APIs in `apps/web/src/app/api/<module>/`. Keep the routing structure.
- Write actions: validate input explicitly (match the module's existing style), check `isAdmin`, scope to the data owner, and write an activity log where the module already does.
- Files are always uploaded with `lib/uploadClient.ts`; module routes take the resulting `fileId`, never raw bytes.

## UI

Defaults for new or changed UI (from taste-skill and impeccable); the user changes them here.

- `DESIGN_VARIANCE: 3/10`: consistent layouts that match the existing modules; no experimental asymmetry.
- `MOTION_INTENSITY: 5/10` (raised from 3 on 2026-11-20): pages fade in (`app/(dashboard)/template.tsx`), cards rise in turn, KPI numbers count up and glide (`CountUp`, `LiveNumber`), bars grow in, icons nudge on hover and press (`theme/sarvix.css`); hover and enter/exit transitions from `lib/motion.ts` (`DUR`, `EASE_OUT`, `SPRING`: the M14 tokens, ADR 0029, the same in Flutter's `Motion`, `check:motion`); scroll may drive only a header's collapse or a progress mark, nothing decorative; no magnetic effects; no overshoot in everyday UI (critically damped springs only), the light overshoot only for rare moments (a goal reached). Demo mode (`lib/demoLive.ts`, `DEMO_LIVE`, off since 2026-11-21) would make numbers and charts drift on screen only, under a "Demo data · live" badge; real values only in use. The Flutter client uses 6/10 (ADR 0006). Both follow the motion rules in `DESIGN.md` §4, including reduced motion.
- `VISUAL_DENSITY: 6/10`: dashboard density, useful information without crowding.

Style: Pearl Aurora (ADR 0029, after Sarvix, ADR 0024): pearl and Aurora Night neutrals and five AA-safe accents, teal first (`schemeVars` and `NEUTRALS` in `theme/palettes.ts`, the same in Flutter's `palettes.dart`, `check:palettes`), Metropolis for all text and headings, never above semibold, white cards with a soft two-layer shadow, the accent's solid pill as the main button, a static aurora wash behind the page, plus `theme/sarvix.css` (the stored id is still `sarvix`) for type, shapes and depth; with a pill top bar and round rail as the frame on laptops and five tabs, a Menu grid and a left drawer on phones (`lib/destinations.ts`); Brand Kit V3.2's swirl-S mark and split-X wordmark. The layouts, rounded icons and page header come from ADR 0008. Look changes go in `theme/`, never in components. **Read `DESIGN.md` §1, §2, §4 and §6 before UI work.** It covers tokens, cards, shadows (`--neu-*`, Tailwind `shadow-*`) and floating layers. Rules that always apply:
- Colours come from scheme tokens only (`accent`, `on-accent`, `container`, `on-container`, `surface`, `surface-muted`, `fg`, `muted`, `line`, `income`, `expense`, `sb-*`), so every accent and dark mode work. `text-on-accent` on `bg-accent`; `bg-accent` buttons render as Sarvix's solid pill automatically. No purple/indigo literals outside `src/theme/` (CI: `check:colors`, `check:palettes`), and no new raw colour, radius or shadow values anywhere else: `check:tokens` compares each file with `scripts/token-baseline.json` and fails when one gains any. No gray text on coloured backgrounds.
- `.liquid-glass` (now solid, like Sarvix's popups) only on floating layers (overlays, command palette, modals, popovers, toasts, flyouts), never stacked, never on in-page chrome. Don't nest cards or wrap everything in cards.
- Every page starts with `<PageHeader>` (`components/ui/PageHeader.tsx`): Sarvix's big centred title, actions at the right, an optional back arrow, and a tinted bar that pins once it scrolls away. It sits outside the page's padding; Home has none. Colours change in `theme/palettes.ts`, never in components.
- Interface icons are Solar (ADR 0030), in the account's style and colour (Settings › Appearance › Icons: six styles, three colour modes; default Bold duotone, Colorful): `<AppIcon name="..." />` on the web (`module` on a place in the app), `SarvixIcon(SIcon.x)` in Flutter, never another icon family or an inline icon (`check:icons`, which lists the artwork, chart and logo exceptions). A new concept is one line in `components/icons/solar.registry.json` (meaning -> Solar name), then `node scripts/make-solar-icons.mjs` (web sprites and Flutter assets; `check:solar` fails when it's stale). Sources and attribution (CC BY 4.0): `docs/icon-sources.md`. Category pictures are separate: `Chip` (web) and `CategoryTile` (Flutter), an artwork pack and one of six background shapes per account (`lib/categoryLook.ts`, `docs/category-icon-packs.md`); never use category artwork for interface icons.
- Numbers, money, percentages and dates follow the account's display settings (Settings › Preferences and Appearance; `lib/display.ts`, ADR 0007): money through `formatMoney` (`lib/bankingSections.ts`, `lib/expensesClient.ts`), shares through `percent()` and dates through `dateLocale()`/`hour12()` (`lib/displayState.ts`); components read `useDisplay()`. Never hard-code a display locale (`en-CA` stays only for `YYYY-MM-DD` keys).
- SSR output stays deterministic: no locale- or time-dependent rendering in client components before mount unless the locale and time zone are fixed.
- Don't restyle other surfaces unless asked, and don't add a font, animation library or UI dependency for looks. The global font is the user's call.

UI tools: `/design-review`; `python .claude/skills/ui-ux-pro-max/scripts/search.py "<query>" --domain ux` for UX rules (ignore colour advice that breaks the palettes); `npm run audit:ui` after UI changes. `/impeccable`: the dials above win over its "go bold" advice; its hooks stay off (they download a native binary); ask before `/impeccable init` or `document`, which overwrite `DESIGN.md`.

## External services

Read `docs/free-resources.md` before adding an outside API or service. Prefer what's already in use. Any external API must be free, keyless where possible, and called from the server, never with passwords or other people's private data in the request. Ask before adding anything paid or key-gated.

**Maps (Trips):** Leaflet only (no react-leaflet). Nominatim from the server only, once per trip save (lat/lng stored; again only if the destination text changes), identified by `NOMINATIM_USER_AGENT`, about 1 request a second, never in a loop. OpenStreetMap tiles with attribution. Map links are plain URL-encoded URLs; no keys or paid map services.

## Tools

- **graphify** (code graph in `graphify-out/`, gitignored): `graphify query "<question>"` before raw searches, `path "<A>" "<B>"` for relationships, `explain "<concept>"` for one concept, `graphify-out/GRAPH_REPORT.md` only for broad architecture review, `graphify update .` after code changes (local AST only). Run it as `.graphify-venv/Scripts/graphify.exe` (gitignored venv; recreate: `python -m venv .graphify-venv`, then `.graphify-venv/Scripts/python.exe -m pip install graphifyy==0.9.69`).
- **TypeScript language server** (`typescript-lsp` plugin, enabled in `.claude/settings.json`): go to definition, find references and type errors while editing. Each machine needs `npm install -g typescript-language-server typescript` once; it uses the app's own TypeScript when it finds it. Before changing a shared function, find its references with it.
- **Library docs** (Next.js 15, Prisma 5, NextAuth v4, Tailwind 3, Framer Motion, Vercel, Neon, Google Drive API): use Context7 (`context7` in `.mcp.json`, keyless, so rate-limited; a free key goes in user settings with `claude mcp add`, never in this file); otherwise the official docs. Never answer version-specific API questions from memory.
- **Reference sites:** `/sarvix-reference-design` measures a public page the user names (clean headless browser, robots.txt obeyed, private addresses and secret-bearing links refused) and writes its report, screenshots and a Sarvix compatibility table outside the repository. It never changes `DESIGN.md`, tokens, themes, components or the Flutter theme; a new token or global change is the owner's call. Don't install `extract-design` or `draw-svg`: they have no licence.
- **chrome-devtools** MCP (`.mcp.json`): verify UI in a real browser only against a non-production site signed in as seeded test users; the prototype phase has none, so UI is checked from Web stages' screenshots. It reads everything in that browser, so never point it at Google, a real account or the production site.
- **Neon**: skills `neon` and `neon-postgres`; refresh with `npx neon@latest skills -s neon -s neon-postgres --agent claude-code -y` (a bare `skills update -y` also upgrades unrelated skills such as taste-skill). The `Neon` MCP server in `.mcp.json` uses OAuth, pinned to project `crimson-fog-91611445`. Prisma: pooled `DATABASE_URL` for queries, direct `DIRECT_URL` for migrations. Never run `neon init`, `neon link` or `neon env pull`: they write the production database URL into a local `.env`.
- **Flutter** (3.47 / Dart 3.13, on PATH, analytics off): the client for web, Android and iPhone in `apps/mobile/`: it signs in to the live site, and Home, Budget's transactions, budgets and goals, and Net Worth read live data (ADR 0006, ADR 0019). Run there: `flutter analyze`, `flutter test`, `flutter run -d chrome`, `flutter build web`. Android needs Android Studio (`flutter doctor`); iPhone needs a Mac. The `dart-flutter` plugin adds Flutter skills and the Dart MCP server (hot reload/restart, widget inspector, runtime errors, pub.dev). While the app runs, after editing `lib/`: hot reload for widget and `build` changes, hot restart for `main()`, `initState` or global state; nothing for comment-only edits. **Live preview** (`docs/flutter-live-preview.md`): the owner runs one VS Code debug session (F5) on the emulator in signed-out "Look around" sample mode, never signed in; after editing `lib/`, connect to its DTD (`dtd` listDtdUris/connect) and call `hot_reload` (or hot restart for the cases above) instead of starting another `flutter run`.
- Keep diffs reviewable; comment only where the code is otherwise hard to follow. Finish implementation, focused checks and runtime verification in the same task when feasible.

---

**These rules are working if:** diffs hold fewer unnecessary changes, fewer rewrites come from overcomplication, and clarifying questions come before implementation rather than after mistakes.
