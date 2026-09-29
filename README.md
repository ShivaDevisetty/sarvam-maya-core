# Personal Dashboard

Self-hosted personal dashboard: Fitness, Calendar, Deadlines, Notes, Files,
Identity & Legal, Money (Expenses & Spending, Banking & Accounts), Habits,
Family, Trips, Vault. Built to run on a laptop now, deploy to
a Raspberry Pi 5 (8GB) unchanged later.

Two accounts, both full administrators with the same access: **Administrator**
and **Admin_Backup** (a backup login). Both see and edit the same data; each keeps its own
password, profile and display preferences.

## Stack
Next.js + TypeScript + Tailwind, PostgreSQL + Prisma, NextAuth (credentials),
Vaultwarden (password vault), Caddy (reverse proxy),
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

  The default `APP_MODE=development` runs Next.js with hot reload. For a
  faster optimized runtime on the Raspberry Pi, set `APP_MODE=production`
  in `.env` and run `docker compose up -d --force-recreate`.

3. Install dependencies and set up the database (first run only):
   ```
   cd app
   npm install
  npx prisma migrate deploy
   npx prisma db seed
   ```

4. Open the app: `http://localhost:3000`
   - Administrator: `admin@dashboard.local` / `changeme-admin`
   - Admin_Backup: `backup_admin@dashboard.local` / `changeme-backup`

   **Change both passwords immediately** — these are seed placeholders.

## What's already wired up

- `docker-compose.yml` — full stack, same file for local dev and the Pi later
- `app/prisma/schema.prisma` — every module's tables, `User` with `role`
  (ADMIN/USER), `ModulePermission` for per-module access control
- `app/prisma/seed.ts` — creates the two admin accounts (Administrator and
  Admin_Backup), both with full access
- `app/src/lib/auth.ts` — NextAuth config + `canAccessModule()` helper used to
  gate every API route and page by role/permission
- `app/src/components/Sidebar.tsx` — the confirmed nav structure, already
  role-aware (admins see everything; per-module permissions would apply only to a USER role)
- Tailwind theme variables in `app/src/app/globals.css` for per-user accent
  color/light-dark theme from Settings > Appearance

## Current modules

Dashboard, Fitness, Calendar, To Do, Notes, Deadlines, Habits, Files,
Settings, and Vault cockpit are implemented. Calendar recurrence,
local file storage, and per-user permissions are wired
through the existing Prisma and NextAuth patterns.

Vault itself is **not** in this schema or database — it's entirely inside
Vaultwarden, accessed through the dashboard's `/vault` cockpit and its secure
web vault at `https://localhost:8443`, or through a Bitwarden-compatible client.
Password storage is never reimplemented in dashboard Prisma.

## Deploying to the Raspberry Pi later

Read `docs/raspberry-pi.md` first: it tracks what must be moved and fixed before the Pi is ready. On the Pi: install Docker, copy this repo,
`cp .env.example .env` with real values, `docker compose up -d`, then run
the same `npm install` / `prisma migrate` / `prisma db seed` steps once
inside the `app` container.
