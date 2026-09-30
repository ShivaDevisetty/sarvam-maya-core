# AI Assistant & Claude Reference Manual

> **Purpose:** This reference manual provides AI assistants (Claude, Antigravity, Copilot, etc.) with the architectural blueprint, design system mappings, conventions, and operational runbooks for the **Personal Dashboard (Raspberry Pi 5 Build)**.

---

## 1. Project Overview & Target Platform

* **Application:** Fully self-hosted, private personal life operating system and dashboard.
* **Stack:** Next.js 15 (App Router) + TypeScript + Tailwind CSS + Framer Motion + Prisma 5 + PostgreSQL 16 + NextAuth v4 + Caddy 2 + Vaultwarden + ntfy.
* **Target Hardware:** **Raspberry Pi 5 (8 GB RAM, ARM64, Debian Bookworm)**.
* **Development Environment:** Windows 11 (amd64) with Docker Desktop.
* **Primary Git Branch:** `Raspberrypi-UI`.
* **Application Directory:** `app/` (mounted into Docker container `dashboard-app` as `./app:/app`).

---

## 2. Design Systems & Module Blueprint

The user interface follows modern design specifications curated from [VoltAgent/awesome-design-md](https://github.com/VoltAgent/awesome-design-md), stored in [`docs/design-systems/`](file:///d:/Personal%20Dashboard%20-%20Raspberry%20Pi%205%20Build/pi-dashboard/docs/design-systems/) and governed by Section 9 of [`DESIGN.md`](file:///d:/Personal%20Dashboard%20-%20Raspberry%20Pi%205%20Build/pi-dashboard/DESIGN.md).

### Module-to-Design System Mapping

| Route | Module | Design Inspiration | Key Components & Files |
| :--- | :--- | :--- | :--- |
| `/dashboard` | **Main Dashboard** | **Linear + Raycast** | [`app/src/components/mood/TelemetryHud.tsx`](file:///d:/Personal%20Dashboard%20-%20Raspberry%20Pi%205%20Build/pi-dashboard/app/src/components/mood/TelemetryHud.tsx), [`app/src/app/api/system/route.ts`](file:///d:/Personal%20Dashboard%20-%20Raspberry%20Pi%205%20Build/pi-dashboard/app/src/app/api/system/route.ts), keyboard shortcut badges (`⌘K`, `T`, `F`, `E`). |
| `/tasks` | **Tasks & Backlog** | **Linear** | [`app/src/components/tasks/LinearCycleProgress.tsx`](file:///d:/Personal%20Dashboard%20-%20Raspberry%20Pi%205%20Build/pi-dashboard/app/src/components/tasks/LinearCycleProgress.tsx), cycle progress indicator, priority tags (`Urgent`, `High`, `Medium`, `Low`). |
| `/deadlines` | **Deadlines & Milestones** | **Linear Triage** | [`app/src/app/(dashboard)/deadlines/page.tsx`](file:///d:/Personal%20Dashboard%20-%20Raspberry%20Pi%205%20Build/pi-dashboard/app/src/app/(dashboard)/deadlines/page.tsx), triage summary metric bar, relative monospace countdowns (`+3d OVERDUE`, `DUE TODAY`, `T-2d`). |
| `/expenses` | **Expenses & Budgeting** | **Stripe** | [`app/src/components/expenses/OverviewTab.tsx`](file:///d:/Personal%20Dashboard%20-%20Raspberry%20Pi%205%20Build/pi-dashboard/app/src/components/expenses/OverviewTab.tsx) (atmospheric dark mesh hero gradient), [`app/src/components/expenses/DigitalReceiptDrawer.tsx`](file:///d:/Personal%20Dashboard%20-%20Raspberry%20Pi%205%20Build/pi-dashboard/app/src/components/expenses/DigitalReceiptDrawer.tsx) (slide-over receipt slip with reference codes and thermal print). |
| `/banking` | **Wallets & Accounts** | **Revolut & Apple Wallet** | [`app/src/components/banking/TripleWalletShowcase.tsx`](file:///d:/Personal%20Dashboard%20-%20Raspberry%20Pi%205%20Build/pi-dashboard/app/src/components/banking/TripleWalletShowcase.tsx), [`app/src/components/banking/InteractiveWallet.tsx`](file:///d:/Personal%20Dashboard%20-%20Raspberry%20Pi%205%20Build/pi-dashboard/app/src/components/banking/InteractiveWallet.tsx) (3 wallets: Credit / Debit / Other in Obsidian, Green, Cognac leathers with Revolut action strip). |
| `/fitness` | **Health & Workouts** | **Apple Health** | [`app/src/components/fitness/AppleActivityRings.tsx`](file:///d:/Personal%20Dashboard%20-%20Raspberry%20Pi%205%20Build/pi-dashboard/app/src/components/fitness/AppleActivityRings.tsx) (3 concentric Move/Exercise/Stand SVG rings), [`app/src/components/fitness/HydrationWave.tsx`](file:///d:/Personal%20Dashboard%20-%20Raspberry%20Pi%205%20Build/pi-dashboard/app/src/components/fitness/HydrationWave.tsx) (fluid glass water intake tracker). |
| `/trips` | **Trips & Travel** | **Airbnb** | [`app/src/components/trips/BoardingPassCard.tsx`](file:///d:/Personal%20Dashboard%20-%20Raspberry%20Pi%205%20Build/pi-dashboard/app/src/components/trips/BoardingPassCard.tsx), aviation tear-off boarding passes with airport codes, flight status banners, and simulated barcodes. |
| `/notes` | **Notes & Ideas** | **Notion** | [`app/src/app/(dashboard)/notes/page.tsx`](file:///d:/Personal%20Dashboard%20-%20Raspberry%20Pi%205%20Build/pi-dashboard/app/src/app/(dashboard)/notes/page.tsx), distraction-free workspace with Notion callout block, tag filter pills, and colorful database properties. |
| `/files` | **Vault & Files** | **macOS Finder + Windows Explorer** | Main view: storage bar and 4 shelf cards (Photos, Videos, Documents, ZIP), each with an animated + Add that uploads straight into that shelf. `/files?cat=PHOTO|VIDEO|DOCUMENT|ZIP` opens a shelf (`components/files/CategoryView.tsx`): drag-and-drop upload box (the user's uiverse cloud design: `.file-upload-*` classes in `globals.css`, greys mapped to palette neutrals; that shelf only; wrong types rejected with a message), Explorer-style Sort (Name, Date modified, Type, More > Size, Asc/Desc, Group by) and View (8 layouts, Details/Preview pane, file name extensions, item check boxes) remembered per shelf in localStorage, and a viewer (`FilePreview.tsx`) for photos, videos, audio, PDF, text and ZIP contents. iPhone HEIC photos show in any browser: Safari natively, others converted in the page by the `heic-to` library (lazy-loaded, nothing converted on the Pi); RAW/AVI and similar show a "Save to open" message. Uploads open the data-packets popup (`UploadProgress.tsx`, `.up-*` styles): real XHR progress, then "<Type> transferred successfully". Files can be hidden (`FileRecord.hidden`, View > Show > Hidden items) and duplicated (`POST /api/files/<id>/duplicate`, "name - Copy.ext") from each file's ⋯ menu. Animated buttons (Add, Add files, Save, Delete with confirm, Copy link) and the upload box are `FxButtons.tsx` + `.fx-*` in `globals.css`. Shelf rules live in `lib/fileKinds.ts` (shared with the API). API: `POST /api/files` takes an optional `category` and validates every file; `GET /api/files/<id>` streams with Range support, `?inline=1` shows safe types sandboxed, `?list=1` lists a ZIP. |
| `/used-repos` | **Attribution** | **GitHub repo window** | `app/src/components/UsedReposView.tsx`: one dark GitHub-style window (owner/repo header, All / Implemented / Reference tabs, PR-style rows) with a spinning glow border in the palette accents (`.rw-*` classes in `globals.css`). The repo list is the `REPOS` array in that file. |
| `/contacts` | **Contacts & Network** | Palette tokens (section engine) | `app/src/lib/contactSections.ts` (fields, next birthday/anniversary), `app/src/app/api/contacts/route.ts` (FAMILY permission), rendered by the shared `SectionView`. |

**Shared record engine.** Banking, Fitness (Workouts, Body, Daily log, DEXA, Goals) and Contacts are driven by field configs (`lib/bankingSections.ts`, `lib/fitnessSections.ts`, `lib/contactSections.ts`) rendered by one component, `components/banking/SectionView.tsx`, with shared validation in `lib/bankingServer.ts` (`cleanBody`, `toDto`). Add a section by adding a config, not a new page.

---

## 2a. Theme, Colour & Visual Style (applies to every module)

**Visual style: Flat Design 2.0 (semi-flat) + Neumorphism 2.0 (soft UI), with Liquid Glass only for floating layers.**
* Surfaces are flat and the same colour as the page. Depth comes from soft double shadows (dark bottom-right, light top-left) mixed from the palette background, plus a hairline edge and a faint top-left sheen. Tokens: `--neu-sm / --neu-md / --neu-lg` (raised), `--neu-inset` (inputs, tracks), `--neu-pressed` (pressed). Tailwind `shadow-sm/md/lg/xl/inner/pressed` map to these, so use the classes, not arbitrary shadows.
* Inputs, selects and textareas are pressed in automatically. `bg-accent` buttons get a top-lit gradient and an accent-tinted shadow. `bg-surface` cards carry the sheen (`.sheen` for tinted cards).
* **Liquid glass** (`.liquid-glass`, sidebar-tinted `.liquid-glass-sb`) is ONLY for layers that float over other content: dashboard overlays on the artwork, command palette, modal dialogs, sidebar flyouts, phone menu button. Never on in-page cards, never stacked.
* The sidebar (`components/Sidebar.tsx`, `.sb-glass`) is flat `--sb-bg` with a soft raised selected pill (`.sb-pill`). Only `--sb-*` tokens inside it.

**Colour palettes (Settings > Appearance).** 30 two-tone palettes, each with light and dark variants, in `app/src/theme/palettes.ts`. Colour 1 paints the sidebar, colour 2 the main area. Theme is Light / Dark / System.
* `applyPalette()` (`src/theme/applyPalette.ts`) sets nine CSS variables on `<html>` (`--bg --text --accent --on-accent --accent-2 --sb-bg --sb-text --sb-active-bg --sb-active-text`) plus `data-palette`, `data-mode` and `data-theme`. Everything else is derived in `globals.css` with `color-mix()`.
* An inline boot script (`paletteBootScript`) paints the palette before first paint (no flash); signed-in values from the database win over the localStorage cache. `PaletteSync` follows the OS when the theme is System.
* **Accent colour** (optional, per account) overrides only `--accent` in the main area; `--on-accent` is picked automatically for contrast. Stored in `User.accentColor` (null = the palette's accent).
* Stored per account: `User.palette`, `User.theme`, `User.accentColor` (Administrator and Admin_Backup choose separately). `PATCH /api/settings` validates them.
* A palette may set its own card edge tint (`edge`), used in light mode.

**Colour rules (enforced in CI).**
* UI chrome uses palette tokens only: Tailwind `accent`, `on-accent`, `accent2`, `accent-soft`, `surface`, `surface-muted`, `fg`, `muted`, `line`, `sb-*`, `danger/success/warning`. `gray-*` is derived from the palette text colour, so it works in every palette and mode.
* Put `text-on-accent` (not `text-white`) on `bg-accent`. `dark:` variants key off `[data-mode="dark"]`.
* No purple/indigo colour literals in the app: `npm run check:colors` fails otherwise (palette data in `src/theme/` and the dashboard mood artwork are exempt). Category colours (expense categories, workout types, file kinds) are fixed, distinct, non-purple hues.
* Every palette variant and accent preset must pass WCAG AA: `npm run check:palettes`.

**Activity buddy.** `components/buddy/`: a small SVG character in the sidebar footer whose mood follows real `/api/` requests (thinking on slow requests, happy after saves, worried on failures, sleeping at night or when idle). It wraps `window.fetch` once and passes every request through unchanged; `/api/system` and `/api/auth` are ignored.

---

## 3. Directory Layout & Architecture

```
pi-dashboard/
├── CLAUDE.md                 <- Claude Code assistant instructions
├── AI_REFERENCE.md           <- This file (cross-assistant architecture guide)
├── DESIGN.md                 <- Master design system documentation & tokens
├── README.md                 <- End-user setup guide & documentation
├── docker-compose.yml        <- Stack: postgres, app, caddy, vaultwarden, ntfy
├── docs/
│   ├── design-systems/       <- Upstream design system .md specifications
│   │   ├── airbnb.DESIGN.md
│   │   ├── apple.DESIGN.md
│   │   ├── linear.app.DESIGN.md
│   │   ├── notion.DESIGN.md
│   │   ├── raycast.DESIGN.md
│   │   ├── revolut.DESIGN.md
│   │   └── stripe.DESIGN.md
│   ├── free-resources.md     <- Registry of free tools & repos used
│   └── raspberry-pi.md       <- Pi 5 migration & deployment checklist
└── app/
    ├── prisma/
    │   ├── schema.prisma     <- Database schema (all modules except Vaultwarden)
    │   ├── migrations/       <- One folder per schema change (applied with migrate deploy)
    │   └── demoData.ts       <- Removable demo data for every module (ids start with demo_)
    ├── scripts/
    │   └── check-colors.cjs  <- CI guard: no purple/indigo colour literals
    └── src/
        ├── app/
        │   ├── (dashboard)/  <- Authenticated dashboard route pages
        │   └── api/          <- Next.js REST API route handlers
        ├── components/       <- React UI components organized by module (buddy/, charts/, ui/, ...)
        ├── lib/              <- Shared utilities, Prisma client, auth, motion, section configs
        └── theme/            <- Colour palettes, applyPalette + boot script, Appearance controls, contrast check
```

---

## 4. Key Architectural Constraints & Rules

1. **Hardware & Resource Limits**:
   * Total RAM allocated on Pi 5 is 8 GB; budget ~1.7 GB total for OS + app stack.
   * Prefer lightweight CSS/SVG animations over heavy canvas or WebGL libraries.
   * Blur and glass effects must run smoothly on low-power client devices.

2. **Security & Data Ownership**:
   * Every API route handler in `app/src/app/api/` must call `getServerSession(authOptions)` and `canAccessModule(...)`.
   * Scope queries with `dataOwnerOf(session.user.id)`. Two ADMIN accounts share one set of data: Administrator (`admin@dashboard.local`) and Admin_Backup (`backup_admin@dashboard.local`, whose `dataOwnerId` points at Administrator). Per-account things (profile, password, preferences, palette, reveal-password checks) use the signed-in account's own id.
   * Locked banking fields are AES-256-GCM encrypted with `FIELD_ENCRYPTION_KEY` (in `.env`); never print or regenerate that key.
   * Password vault credentials live **strictly** in Vaultwarden; **never** create Prisma models for vault secrets.

3. **Shell & PowerShell Quirks on Windows**:
   * Wrap paths with parentheses in double quotes when running commands (e.g. `git add "app/src/app/(dashboard)/tasks/page.tsx"`).
   * Docker bind-mounts `./app:/app`. Always stage modified files with `git add` right after modifying to prevent uncommitted work from being overwritten during container syncs.

---

## 5. Development Runbook

### Typechecking & Build Verification
Always verify changes locally before committing:

```bash
# 1. Typecheck (0 errors required)
cd app
npx tsc --noEmit

# 2. Production build compilation
npm run build

# 3. Colour checks (CI runs both)
npm run check:palettes   # every palette variant and accent preset passes WCAG AA
npm run check:colors     # no purple/indigo literals in the app
```

### Database changes
```bash
# Generate SQL for a schema change, save it as a new folder in app/prisma/migrations/, then apply it
docker exec dashboard-app sh -c 'npx prisma migrate diff --from-url "$DATABASE_URL" --to-schema-datamodel prisma/schema.prisma --script'
docker exec dashboard-app npx prisma migrate deploy
docker exec dashboard-app npx prisma generate   # and `npx prisma generate` on the host for the IDE
```
Never run `prisma migrate reset`, `DROP`/`TRUNCATE` or `docker compose down -v` without asking the user.

### Demo data
```bash
docker exec dashboard-app npm run demo              # add (replaces earlier demo rows)
docker exec dashboard-app npm run demo -- --remove  # remove all of it; real data is untouched
```

### Docker Container Operations
```bash
# View active stack
docker ps

# Restart the Next.js application container. The app runs in production mode (APP_MODE=production):
# it rebuilds on start (about 1-2 minutes), and code changes only show after a restart.
docker restart dashboard-app

# Inspect live container logs
docker logs --tail 30 -f dashboard-app

# Check system telemetry endpoint
curl -s http://localhost:3000/api/system
```

### Git Workflow
```bash
# Always work on the Pi branch
git checkout Raspberrypi-UI

# Stage changes carefully (quote paths with parentheses)
git add "app/src/app/(dashboard)/deadlines/page.tsx"

# Commit with a clear descriptive message
git commit -m "Your concise commit summary"

# Push over HTTPS (the SSH 'origin' remote fails on this laptop)
GIT_TERMINAL_PROMPT=0 git push https://github.com/ShivaDevisetty/pi-dashboard.git Raspberrypi-UI
```

Commit and push only when the user asks. Never commit `.env`, the SSH keys `exit`/`exit.pub`, `node_modules`, `.next` or `storage/`. The repo stores LF line endings (`.gitattributes`); "CRLF will be replaced by LF" warnings on Windows are harmless.
