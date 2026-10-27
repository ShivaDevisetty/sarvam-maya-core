# Instructions for Gemini / Antigravity

Before changing anything in this repository, read these files. They are the source of truth and are kept up to date:

1. [`CLAUDE.md`](CLAUDE.md): project rules that apply to every AI assistant, not only Claude (security, Vercel/Neon hosting constraints, pipelines, UI rules, workflow). If anything here disagrees with it, CLAUDE.md wins.
2. [`docs/ai-reference.md`](docs/ai-reference.md): architecture, modules, the theme and colour system, and runbooks (build, checks, database migrations, demo data, Docker, Git).
3. [`DESIGN.md`](DESIGN.md): design tokens and UI rules (Cashew's style: Material 3 colours from one accent, Metropolis, Material rounded icons; ADR 0008).

How to work here:

* Work through the whole task without stopping; ask only before commits, pushes, or anything run against Neon, Vercel or Google Drive.
* Never search or read `node_modules/`, `.next/`, `apps/web/public/cashew/` (a large build), `graphify-out/`, `build/` or `.dart_tool/`.
* Find code with the code map before searching files: `.graphify-venv/Scripts/graphify.exe query "<question>"` (also `explain "<concept>"`, `path "<A>" "<B>"`). Then read only the files it points to.
* The project's skills are plain instructions in `.claude/skills/<name>/SKILL.md` and `.agents/skills/<name>/SKILL.md`. Read and follow the matching one: `plan-review` before a new module, schema change or a change across more than 3 files; `investigate` for bugs; `module-audit` after changing a module or API route; `design-review` after UI changes; `ship` when asked to commit; `break-ui` to test a screen with worst-case data; `ponytail` / `ponytail-review` / `ponytail-audit` for lazy senior developer minimalism (YAGNI, anti-bloat, code deletion over addition per [`AGENTS.md`](AGENTS.md)).

The rules that matter most:

* Every API route calls `getServerSession(authOptions)` and `isAdmin(role)`, and scopes data with `dataOwnerOf(...)`.
* UI colours come only from the scheme tokens (`accent`, `on-accent`, `container`, `on-container`, `surface`, `surface-muted`, `fg`, `muted`, `line`, `income`, `expense`, `sb-*`). No purple/indigo colour literals outside `src/theme/`; run `npm run check:colors` and `npm run check:palettes` from `apps/web/`.
* Every page starts with `<PageHeader>`; icons render through `<AppIcon>`; money, numbers and dates follow the display settings (`formatMoney`, `percent()`, `dateLocale()`/`hour12()`, `useDisplay()`; `lib/display.ts`).
* Money → Budget is Cashew's web build in `apps/web/public/cashew/`, made from `apps/web/cashew.patch`. Never edit that folder by hand; rebuild it as `apps/web/public/cashew/SOURCE.md` says.
* Verify with `npx tsc --noEmit` and `npm run build` in `apps/web/`, then `docker restart sarvam-maya-core-app` (local).
* The live site (https://sarvam-maya-core.vercel.app) changes only through the PROD pipeline (`.github/workflows/prod.yml`, run by hand, disabled for now). Pushing `main` never deploys. The DEV pipeline (`dev.yml`) runs on pushes to `feat/sarvam-maya-core` (ADR 0009).
* Commit or push only when the user asks. Never commit `.env`, the SSH keys `exit`/`exit.pub`, `node_modules`, `.next`, `.vercel`, `graphify-out/` or `storage/`. Push over HTTPS: `git push https://github.com/ShivaDevisetty/sarvam-maya-core.git feat/sarvam-maya-core`.
* Ask before destructive actions (`prisma migrate reset`, `DROP`/`TRUNCATE`, `docker compose down -v`, force-push) and before anything run against Neon or Google Drive. Passwords and credentials live in the native Vault module (/vault) and are encrypted with AES-256-GCM.
