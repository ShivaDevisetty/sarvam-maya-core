# Instructions for Gemini / Antigravity

Before changing anything in this repository, read these files. They are the source of truth and are kept up to date:

1. [`docs/ai-reference.md`](docs/ai-reference.md): architecture, modules, the theme and colour system, and runbooks (build, checks, database migrations, demo data, Docker, Git).
2. [`DESIGN.md`](DESIGN.md): design tokens and UI rules (Cashew's style: Material 3 colours from one accent, Metropolis, Material rounded icons; ADR 0008).
3. [`CLAUDE.md`](CLAUDE.md): project rules that apply to every AI assistant, not only Claude (security, Vercel/Neon hosting constraints, workflow).

The rules that matter most:

* Every API route calls `getServerSession(authOptions)` and `isAdmin(role)`, and scopes data with `dataOwnerOf(...)`.
* UI colours come only from the scheme tokens (`accent`, `on-accent`, `container`, `on-container`, `surface`, `fg`, `muted`, `line`, `sb-*`). No purple/indigo colour literals outside `src/theme/`; run `npm run check:colors` and `npm run check:palettes` from `apps/web/`.
* Verify with `npx tsc --noEmit` and `npm run build` in `apps/web/`, then `docker restart sarvam-maya-core-app` (local); production deploys from Vercel.
* Commit or push only when the user asks. Never commit `.env`, the SSH keys `exit`/`exit.pub`, `node_modules`, `.next` or `storage/`. Push over HTTPS: `git push https://github.com/ShivaDevisetty/sarvam-maya-core.git feat/sarvam-maya-core`.
* Ask before destructive actions (`prisma migrate reset`, `DROP`/`TRUNCATE`, `docker compose down -v`, force-push). Passwords live only in Bitwarden and never go into Prisma (ADR 0005).
