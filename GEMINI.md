# Instructions for Gemini / Antigravity

Before changing anything in this repository, read these files. They are the source of truth and are kept up to date:

1. [`CLAUDE.md`](CLAUDE.md): project rules that apply to every AI assistant, not only Claude (security, Vercel/Neon hosting constraints, pipelines, UI rules, workflow). If anything here disagrees with it, CLAUDE.md wins.
2. [`docs/ai-reference.md`](docs/ai-reference.md): architecture, modules, the theme and colour system, and runbooks (build, checks, database migrations, demo data, Git).
3. [`DESIGN.md`](DESIGN.md): design tokens and UI rules (Sarvix, ADR 0024: grey neutrals and five accents, Metropolis, Two-colour interface icons).

How to work here:

* Work through the whole task without stopping; ask only before commits, pushes, or anything run against Neon, Vercel or Google Drive.
* Never search or read `node_modules/`, `.next/`, `graphify-out/`, `build/` or `.dart_tool/`.
* Find code with the code map before searching files: `.graphify-venv/Scripts/graphify.exe query "<question>"` (also `explain "<concept>"`, `path "<A>" "<B>"`). Then read only the files it points to.
* The project's skills are plain instructions in `.claude/skills/<name>/SKILL.md` and `.agents/skills/<name>/SKILL.md`. Read and follow the matching one: `plan-review` before a new module, schema change or a change across more than 3 files; `investigate` for bugs; `module-audit` after changing a module or API route; `design-review` after UI changes; `ship` when asked to commit; `break-ui` to test a screen with worst-case data; `ponytail` / `ponytail-review` / `ponytail-audit` for lazy senior developer minimalism (YAGNI, anti-bloat, code deletion over addition per [`AGENTS.md`](AGENTS.md)).

The rules that matter most:

* Every API route calls `getServerSession(authOptions)` and `isAdmin(role)` (`isAuthorizedUser(role)` on Spending and Fitness, which admits invited members), and scopes data with `dataOwnerOf(...)`.
* No password, private key or seeded credential in the code or on the login page. The Vault is encrypted on the server: never call it zero-knowledge, and send a password to the browser only after the view password.
* UI colours come only from the scheme tokens (`accent`, `on-accent`, `container`, `on-container`, `surface`, `surface-muted`, `fg`, `muted`, `line`, `income`, `expense`, `sb-*`). No purple/indigo colour literals outside `src/theme/`; run `npm run check:colors` and `npm run check:palettes` from `apps/web/`.
* Every page starts with `<PageHeader>`; icons render through `<AppIcon>`; money, numbers and dates follow the display settings (`formatMoney`, `percent()`, `dateLocale()`/`hour12()`, `useDisplay()`; `lib/display.ts`).
* Money → Cashflow is the app's own (ADR 0019). The category pictures (Freepik, credited in Settings › Credits) are in `apps/web/public/category-icons/`.
* Nothing runs locally: no Docker, local Postgres or dev server. Verify with `npx tsc --noEmit --noUnusedLocals --noUnusedParameters` and `npm run build` in `apps/web/`, then, with the owner's go-ahead, push `feat/sarvam-maya-core` and run the non-deploying **Web stages** workflow (`stage-web.yml`, `screens` on); the DEV pipeline is disabled since 2026-11-07 (CLAUDE.md › Pipelines).
* The live site (https://sarvam-maya-core.vercel.app) changes only through the PROD pipeline (`.github/workflows/prod.yml`, run by hand from `main`). Pushing `main` never deploys. The DEV pipeline (`dev.yml`) runs on pushes to `feat/sarvam-maya-core` (ADR 0009).
* Commit or push only when the user asks. Never commit `.env`, the SSH keys `exit`/`exit.pub`, `node_modules`, `.next`, `.vercel`, `graphify-out/` or `storage/`. Push over HTTPS: `git push https://github.com/ShivaDevisetty/sarvam-maya-core.git feat/sarvam-maya-core`.
* Ask before destructive actions (`prisma migrate reset`, `DROP`/`TRUNCATE`, force-push) and before anything run against Neon or Google Drive. Passwords and credentials live in the native Vault module (/vault) and are encrypted with AES-256-GCM.
