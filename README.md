# Personal Dashboard

Self-hosted personal dashboard: Fitness, Calendar, Deadlines, Notes, Files,
Visa Tracker, Money (Finance/Banking/Subscriptions/Bills), Habits, Family,
Travel, Chatbot (local LLM), Vault. Built to run on a laptop now, deploy to
a Raspberry Pi 5 (8GB) unchanged later.

Two accounts: **Admin** (full frontend + backend access) and **User1**
(frontend only, module-by-module permissions set by Admin).

## Stack
Next.js + TypeScript + Tailwind, PostgreSQL + Prisma, NextAuth (credentials),
Ollama (local LLM), Vaultwarden (password vault), Caddy (reverse proxy),
ntfy (notifications), Docker Compose. Everything free, no paid tiers.

## First-time setup

1. Copy environment variables:
   ```
   cp .env.example .env
   ```
   Edit `.env` — set real values for `POSTGRES_PASSWORD` and generate a
   real `NEXTAUTH_SECRET` with `openssl rand -base64 32`.

2. Start the stack:
   ```
   docker compose up -d
   ```

3. Install dependencies and set up the database (first run only):
   ```
   cd app
   npm install
   npx prisma migrate dev --name init
   npx prisma db seed
   ```

4. Pull the local LLM model (first run only):
   ```
   docker exec -it dashboard-ollama ollama pull llama3.2:3b
   ```

5. Open the app: `http://localhost:3000`
   - Admin login: `admin@dashboard.local` / `changeme-admin`
   - User1 login: `user1@dashboard.local` / `changeme-user1`

   **Change both passwords immediately** — these are seed placeholders.

## What's already wired up

- `docker-compose.yml` — full stack, same file for local dev and the Pi later
- `prisma/schema.prisma` — every module's tables, `User` with `role`
  (ADMIN/USER), `ModulePermission` for per-module access control
- `prisma/seed.ts` — creates Admin + User1 with sensible default
  permissions (Vault and Settings always Admin-only; Family and Calendar
  default to shared with User1)
- `src/lib/auth.ts` — NextAuth config + `canAccessModule()` helper used to
  gate every API route and page by role/permission
- `src/components/Sidebar.tsx` — the confirmed nav structure, already
  role-aware (Admin sees everything, User1 sees only permitted modules)
- Tailwind theme variables in `globals.css` for per-user accent
  color/light-dark theme from Settings > Appearance

## What's not built yet (next steps, module by module)

Each module needs: an API route (list/create/update/delete, checking
`canAccessModule`), a page under `src/app/(dashboard)/<module>/`, and a
form/list UI. Build Dashboard + one or two core modules first (Fitness,
Notes) to prove the pattern, then repeat for the rest.

Vault itself is **not** in this schema or database — it's entirely inside
Vaultwarden, accessed via its own web UI (proxied at `/vault` through
Caddy) or a Bitwarden-compatible client. The dashboard's "Vault" sidebar
item should deep-link there rather than reimplement password storage.

## Deploying to the Raspberry Pi later

No code changes needed. On the Pi: install Docker, copy this repo,
`cp .env.example .env` with real values, `docker compose up -d`, then run
the same `npm install` / `prisma migrate` / `prisma db seed` steps once
inside the `app` container.
