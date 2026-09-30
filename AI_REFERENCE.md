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
| `/files` | **Vault & Files** | **macOS Finder** | [`app/src/app/(dashboard)/files/page.tsx`](file:///d:/Personal%20Dashboard%20-%20Raspberry%20Pi%205%20Build/pi-dashboard/app/src/app/(dashboard)/files/page.tsx), proportional storage breakdown bar (Documents, Photos, Videos, ZIP) and 3D animated physical folders. |
| `/used-repos` | **Attribution** | **Open Source Registry** | [`app/src/components/UsedReposView.tsx`](file:///d:/Personal%20Dashboard%20-%20Raspberry%20Pi%205%20Build/pi-dashboard/app/src/components/UsedReposView.tsx) & [`docs/free-resources.md`](file:///d:/Personal%20Dashboard%20-%20Raspberry%20Pi%205%20Build/pi-dashboard/docs/free-resources.md), full attribution of all open-source libraries and prompts. |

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
    │   └── schema.prisma     <- Database schema (all modules except Vaultwarden)
    └── src/
        ├── app/
        │   ├── (dashboard)/  <- Authenticated dashboard route pages
        │   └── api/          <- Next.js REST API route handlers
        ├── components/       <- React UI components organized by module
        └── lib/              <- Shared utilities, Prisma client, auth, motion
```

---

## 4. Key Architectural Constraints & Rules

1. **Hardware & Resource Limits**:
   * Total RAM allocated on Pi 5 is 8 GB; budget ~1.7 GB total for OS + app stack.
   * Prefer lightweight CSS/SVG animations over heavy canvas or WebGL libraries.
   * Blur and glass effects must run smoothly on low-power client devices.

2. **Security & Data Ownership**:
   * Every API route handler in `app/src/app/api/` must call `getServerSession(authOptions)` and `canAccessModule(...)`.
   * Scope queries with `dataOwnerOf(session.user.id)`.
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

# 2. Production build compilation (44 routes)
npm run build
```

### Docker Container Operations
```bash
# View active stack
docker ps

# Restart the Next.js application container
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

# Push to origin
git push origin Raspberrypi-UI
```
