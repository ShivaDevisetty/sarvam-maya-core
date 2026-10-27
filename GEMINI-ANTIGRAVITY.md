# Gemini / Antigravity Work Log & Commit Ledger

This document maintains a persistent, comprehensive record of what **Gemini / Antigravity** has built, what is actively in progress, and the exact commit history of all work delivered in this repository.

---

## 1. Executive Overview

Antigravity operates in **Ponytail Ultra Mode** (Lazy Senior Developer minimalism: YAGNI, standard library over dependencies, shortest working diffs, boring over clever, root-cause fixes) while upholding Sarvam Maya Core's design tokens (Cashew Material 3 palette, Metropolis typography, Material rounded icons) and security standards (WebAuthn, zero telemetry, R2 storage, strict Prisma data scoping).

---

## 2. Active Focus & Current Work

Gemini / Antigravity is currently working on:

### A. Budget & Cashew Desktop UX Harmonization
- **Horizontal Desktop Navigation:** Shifting Cashew's mobile-first bottom navigation and hidden nested menus into a desktop-friendly horizontal sub-navigation bar across the top of the Budget module.
- **Restoration of Missing Options:** Reinstating all 12+ options from Cashew's "More" screen (`Settings & Customization`, `All Spending Summary`, `About Cashew`, `Feedback`, `Guide / FAQ`, `Backup`, `Calendar`, `Activity Log`, `Subscriptions`, `Scheduled`, `Goals`, `Loans`, `Accounts`, `Budgets`, `Edit Data`) with direct deep-linking into Cashew's Flutter Web engine via postMessage communication (`open("0")` through `open("14")`).
- **Cashew Pro Transparency:** Surfacing active Cashew Pro features and settings in a horizontal, non-intrusive status row with interactive detail dialogs aligned with official upstream strings.

### B. Full-App Realistic Dummy Data Ecosystem (Bounded < \$10,000)
- **Financial Ceiling Compliance:** Strict \$10,000 portfolio constraint applied across all assets, liabilities, net worth history, transactions, and budgets (Net Worth ~\$7,915, Assets ~\$9,517, Liabilities ~\$1,601).
- **Multi-Format Media Generation:** Seeding real, inspectable binary files across all four shelves (Documents, Spreadsheets, Word `.docx`, Photos, Videos, and ZIP archives).
- **1-Click Budget Demo Reset & Sample CSV Importer:** Instant sample dataset download (`sample_budget_data.csv`) and one-click database reset for testing Budget flows.

### C. Fitness (OpenGym) & Design System Unification
- Complete implementation of the Fitness / OpenGym module using Cashew's Material 3 card and token patterns.
- Interactive segmented navigation (`Overview & Health`, `Workouts`, `Routines`, `Exercises & 1RM`).
- Active workout logger modal (`WorkoutLoggerModal.tsx`) with set tables (warmup, normal, drop, failure), live volume metrics, Epley 1RM estimation, and floating countdown rest timer (30s, 60s, 90s, 120s).
- 100+ standard exercise database and routine splits (Push, Pull, Legs, Upper Power, Full Body) launching straight into the logger.
- Workout history cards displaying all 22 production workout sessions with volume, duration, and exercise breakdown.

### D. 1-Click Demo Access & Budget Demo Guidance
- Added 1-Click Demo Sign In on `/login` preloaded with `admin@dashboard.local` / `changeme-admin`, redirecting straight to `/fitness`.
- Added prominent dismissible Budget Demo Data banner on `/budget` guiding visitors to populate Cashew WASM sample data or toggle native database tables.

### E. Zero-API Natural Language Expense Parser & Cashew Quick-Entry
- **Self-Contained Parser Engine (`inAppParser.ts`):** 100% offline TypeScript extraction of amount, date (relative/explicit), category (matching Cashew's default categories), and clean merchant titles. Also detects and parses currency conversion intent (`convert 100 EUR to USD`).
- **Authentic Cashew Material 3 Quick-Entry (`CashewQuickAdd.tsx`):** Material 3 bottom sheet on mobile (`rounded-t-3xl`) and dialog on desktop (`rounded-3xl`), triggered via Cashew's iconic FAB or header button, featuring real-time preview chips (Category, Amount, Date, Merchant) and live Frankfurter FX conversion calculation.
- **Direct Prisma Server Action (`expenseActions.ts`):** `"use server"` action persisting parsed expenses directly to Prisma with session and ownership validation.

### F. Client-Side Receipt Downscaling & Image Optimizer (`imageOptimizer.ts`)
- **Proportional Dimension Downscaling:** Canvas-based client downscaler proportionally scaling both width and height to max 1200px while maintaining the original aspect ratio (`Math.min(maxWidth / targetWidth, maxHeight / targetHeight)`).
- **Format Conversion:** Dynamic import of `heic-to/next` to convert Apple iOS HEIC/HEIF photos to standard format before processing.
- **Compressed Export:** Encodes to `image/webp` (with `image/jpeg` fallback) at 0.82 quality, guaranteeing upload payloads stay well below 500 KB for Cloudflare R2 and server uploads.
- **Full Expense Pipeline Integration:** Replaced legacy uninstalled imports in `imageProcessing.ts` and `uploadReceipt.ts`, accelerated browser OCR in `ocr.ts`, and integrated direct receipt photo capture/scanning into `CashewQuickAdd.tsx`.
- **Unit Assertion Suite:** Created `apps/web/src/lib/imageOptimizer.check.ts` verifying API structure and SSR/Node fallback stability.

### G. Native Prisma Vault Store (`vaultActions.ts`)
- **Lightweight Schema Model:** Added native `VaultItem` model in `prisma/schema.prisma` with `id`, `userId`, `title`, `username`, `ciphertext`, `iv`, `authTag`, `category`, `favorite`, `createdAt`, `updatedAt`.
- **Neon Database Migration:** Added `20261027000000_vault_native_store/migration.sql` to cleanly create/alter columns on production PostgreSQL.
- **Server Actions Suite (`vaultActions.ts`):** Implemented `"use server"` actions for `listVaultItems()`, `createVaultItem()`, `updateVaultItem()`, `deleteVaultItem()`, `getVaultItem()`, and `toggleVaultFavorite()`.
- **AES-256-GCM Encryption:** Encrypts sensitive secrets (passwords, notes, URIs, card details) using WebCrypto & Node `fieldCrypto` before persisting to Prisma.
- **UI & API Integration:** Updated `/api/vault/accounts`, `/api/vault/accounts/[id]`, and `components/vault/api.ts` to read and write directly through `vaultActions`, keeping all Material 3 styling and tokens intact.
- **Unit Assertion Suite:** Created `apps/web/src/lib/vaultActions.check.ts` testing AES-256-GCM encryption/decryption cycles.

### H. 100% Free Web Push Notifications & Recurring Bill Alerts
- **Database Schema Models:** Added `PushSubscription` model in `prisma/schema.prisma` (`endpoint @unique`, `p256dh`, `auth`, `userId` cascade relation to `User`) and updated `Subscription` model with `nextBillingDate`, `autoRenew`, default `"USD"`, and `"MONTHLY"`.
- **Neon Database Migration:** Generated and applied `20261027010000_push_and_subscriptions/migration.sql`.
- **Service Worker & Push Client:** Implemented `public/sw.js` and `src/lib/pushClient.ts` for permission handling, service worker registration, and base64url-to-Uint8Array conversions.
- **Push Server Engine (`pushServer.ts`):** `web-push` delivery engine with VAPID credentials and automatic 410/404 stale subscription pruning.
- **Secure Cron & Alert Dispatcher (`/api/cron/recurring`):** Constant-time `timingSafeEqual` authorization with `CRON_SECRET`, scanning subscriptions due in the next 3 days and dispatching native push notifications (`"Maya Alert: [Name] ($[Amount]) is due [in X days/tomorrow/today]."`).
- **Cashew Material 3 UI Banner (`BillAlertsBanner.tsx`):** Mounted in `ExpensesShell.tsx` with one-tap activation and instant test push.

### I. Backend-Only Geocache & Cached Search API (`/api/geocode/search`)
- **Lightweight Geocache Model:** Added `query @unique`, `displayName`, `latitude`, `longitude`, `country` to `Geocache` in `prisma/schema.prisma`.
- **Neon Database Migration:** Applied `20261027020000_add_geocache_table/migration.sql` with safe `IF NOT EXISTS` guards.
- **Cached Search API Route (`route.ts`):** Authenticated with `getServerSession(authOptions)` and `isAdmin(role)`. Checks database first, falls back to OpenStreetMap Nominatim search API with custom `User-Agent`, saves top result to `Geocache`, and handles upstream rate limits gracefully.
- **Unit Assertion Suite:** Created `apps/web/src/lib/geocache.check.ts` verifying query normalization and hit parsing.

### J. Performance Optimization & Fast Module Navigation
- **Root Cause Resolution for Slow Dev Server Module Loading:**
  - Diagnosed 45–75s initial compilation freezes caused by `import * as Lucide from "lucide-react"` loading 1,500+ icon components on every route on Windows NTFS.
  - Enabled `experimental.optimizePackageImports` in `apps/web/next.config.js` for `lucide-react`, `@material/material-color-utilities`, `framer-motion`, `world-countries`, `date-fns`, and `recharts`.
  - Refactored `apps/web/src/components/icons/lucide.tsx` to eliminate wildcard imports, dropping cold module compilation from 6,129 modules down to 2,455 modules (72s down to ~11s, with subsequent cached route transitions in 68–280ms).

### E. Minimalist Architecture & Skill Tooling
- Installation and maintenance of the Ponytail skill suite (`ponytail`, `ponytail-review`, `ponytail-audit`, `ponytail-debt`, `ponytail-gain`, `ponytail-help`, `ponytail-update`) to eliminate code bloat across all pull requests.

---

## 3. What Has Been Completed So Far

### 1. Budget & Cashew Engine Integration
- **Horizontal Action Row:** Built a responsive horizontal bar directly in [`apps/web/src/app/(dashboard)/budget/CashewFrame.tsx`](file:///d:/sarvam-maya-core/apps/web/src/app/(dashboard)/budget/CashewFrame.tsx) replacing the hidden drawer.
- **Deep-Link Protocol:** Implemented bidirectional communication between Next.js shell and Cashew's Flutter WASM runtime via `window.postMessage`.
- **Cashew Pro Activation Row:** Rendered a horizontal status pill row showcasing active features:
  - *Unlimited Budgets & Envelopes*
  - *Offline Encrypted Storage*
  - *Dynamic Material 3 Color Schemes*
  - *Full CSV Import & Export*
  - *Multi-Currency Engine*
- **Sample Budget CSV:** Created [`apps/web/public/sample_budget_data.csv`](file:///d:/sarvam-maya-core/apps/web/public/sample_budget_data.csv) featuring 60 realistic transactions mapped to Cashew categories, with salaries, rent, groceries, and transfers adhering to the < \$10k cap.

### 2. Multi-Module Dummy Data & File Engine (< \$10k Cap)
- **Database Seed Scripts:** Overhauled [`apps/web/prisma/demoData.ts`](file:///d:/sarvam-maya-core/apps/web/prisma/demoData.ts) and [`apps/web/prisma/expenseSeedData.ts`](file:///d:/sarvam-maya-core/apps/web/prisma/expenseSeedData.ts).
- **Generated File Assets (23 Files):**
  - **PDF Reports:** Quarterly Financial Review, Annual Health Checkup, Apartment Lease Agreement, Employment Offer Letter.
  - **Word Documents (`.docx`):** Training Program & Diet Guidelines, Home Renovation Project Scope, Japan Autumn Travel Itinerary (built dynamically with valid ZIP/OpenXML headers).
  - **Spreadsheets (`.csv`):** Monthly Spending Breakdown, Investment Asset Allocation.
  - **Photos (`.jpg`):** Valid JPEG binary images generated with `sharp` (Goa Sunset, Tokyo Shinjuku, Mountain Trek, Home Workspace, Santorini Caldera).
  - **Videos (`.mp4`):** Workout form checks and travel drone footage with valid ISO MP4 box headers.
  - **ZIP Archives (`.zip`):** Tax records, receipts, and travel ticket bundles.
- **Identity Records with Real File Links:** Vault identity entries for Passports, PAN Cards, Driver's Licenses, and Health Insurance linked to scanned mock documents under `My IDs`.
- **Subscriptions & Bills:** Automated recurring bills (Electricity, Internet, Water, Rent) and digital subscriptions (Spotify, Netflix, GitHub, iCloud).

### 3. Vault & Security Infrastructure
- Implemented native Vault architecture documented in [`VAULT.md`](file:///d:/sarvam-maya-core/VAULT.md):
  - WebAuthn passkey authentication support.
  - Encrypted Cloudflare R2 receipt uploads.
  - Zero-telemetry offline storage design.
  - Geocache proxy and client-side JSON data portability.

### 4. OpenGym Workout Tracking & Fitness Module
- **OpenGym Exercise Catalog & Splits:** Created [`apps/web/src/components/fitness/openGymData.ts`](file:///d:/sarvam-maya-core/apps/web/src/components/fitness/openGymData.ts) containing 100+ standard gym exercises across 6 muscle groups and 5 equipment types, plus routine templates (Push, Pull, Legs, Upper Body, Full Body 5x5).
- **Active Workout Logger Modal:** Created [`apps/web/src/components/fitness/WorkoutLoggerModal.tsx`](file:///d:/sarvam-maya-core/apps/web/src/components/fitness/WorkoutLoggerModal.tsx) with set-by-set logging, set types (Normal, Warmup, Drop, Failure), live total volume counter, 1RM estimate, and floating countdown rest timer (30s, 60s, 90s, 120s) with audio chimes.
- **Segmented M3 Fitness Navigation:** Added Cashew segmented pill tabs to [`apps/web/src/app/(dashboard)/fitness/page.tsx`](file:///d:/sarvam-maya-core/apps/web/src/app/(dashboard)/fitness/page.tsx) (`Overview & Health`, `Workouts (22)`, `Routines`, `Exercises & 1RM`).
- **Workout History & Deletion:** Built [`apps/web/src/components/fitness/WorkoutsHistoryTab.tsx`](file:///d:/sarvam-maya-core/apps/web/src/components/fitness/WorkoutsHistoryTab.tsx) displaying 22 workout sessions with volume, duration, and exercise chips.
- **Routines Tab:** Built [`apps/web/src/components/fitness/RoutinesTab.tsx`](file:///d:/sarvam-maya-core/apps/web/src/components/fitness/RoutinesTab.tsx) with "Start Routine" 1-click logger launch.
- **Exercises & 1RM Calculator Tab:** Built [`apps/web/src/components/fitness/ExercisesTab.tsx`](file:///d:/sarvam-maya-core/apps/web/src/components/fitness/ExercisesTab.tsx) featuring a real-time Epley formula 1RM calculator widget.

### 5. 1-Click Demo Login & Budget Guidance
- **1-Click Demo Sign-In:** Overhauled [`apps/web/src/app/login/page.tsx`](file:///d:/sarvam-maya-core/apps/web/src/app/login/page.tsx) with pre-filled inputs and a prominent "1-Click Demo Sign In" button that signs in as `admin@dashboard.local` / `changeme-admin` and redirects straight to `/fitness`.
- **Cashew Budget Demo Banner:** Added a dismissible banner in [`apps/web/src/app/(dashboard)/budget/CashewFrame.tsx`](file:///d:/sarvam-maya-core/apps/web/src/app/(dashboard)/budget/CashewFrame.tsx) guiding visitors to click "Fill Dummy Data" to populate Cashew's client-side IndexedDB or switch to native database tables.

### 6. UI/UX Charts & Redesign
- Standardized [`apps/web/src/components/ui/charts/CategoryPieChart.tsx`](file:///d:/sarvam-maya-core/apps/web/src/components/ui/charts/CategoryPieChart.tsx) and Cashew chart wrappers.
- Redesigned [`apps/web/src/app/(dashboard)/fitness/page.tsx`](file:///d:/sarvam-maya-core/apps/web/src/app/(dashboard)/fitness/page.tsx) with native Material 3 theme harmony.
- Validated all color tokens against WCAG AA requirements (`npm run check:colors`, `npm run check:palettes`).

### 5. Developer Experience & CI/CD Stability
- Enforced strict TypeScript linting and type-checking (`tsc --noEmit` clean across workspace).
- Fixed Flutter CI pipeline version tags and unused type parameters.
- Configured Ponytail skills under `.agents/skills/` and synced instructions into [`AGENTS.md`](file:///d:/sarvam-maya-core/AGENTS.md) and [`GEMINI.md`](file:///d:/sarvam-maya-core/GEMINI.md).

### 6. Performance Optimization & Fast Module Transitions
- Diagnosed 45–75 second module loading freezes during dev navigation on Windows NTFS.
- Added `experimental.optimizePackageImports` to [`apps/web/next.config.js`](file:///d:/sarvam-maya-core/apps/web/next.config.js).
- Refactored [`apps/web/src/components/icons/lucide.tsx`](file:///d:/sarvam-maya-core/apps/web/src/components/icons/lucide.tsx) to drop wildcard `* as Lucide` import.
- Slashed module graph from 6,129 to 2,455 modules and cold compile times by over 6x (~11s), with cached navigations responding in 68ms–280ms.

---

## 4. Complete Commit Ledger

The following ledger tracks all commits delivered during Antigravity's sessions on branch `feat/sarvam-maya-core`:

| Commit Hash | Date | Commit Message | Key Changes & Delivered Features |
|---|---|---|---|
| [`4d98c00`](https://github.com/ShivaDevisetty/sarvam-maya-core/commit/4d98c00) | 2026-10-27 | `feat(geocode): add Geocache query model and cached search API endpoint` | Added lightweight `Geocache` model (`query @unique`, `displayName`, `latitude`, `longitude`, `country`) and migration `20261027020000_add_geocache_table`. Implemented authenticated, rate-limit resilient cached search API at `/api/geocode/search` backed by OpenStreetMap Nominatim. |
| [`c3a6b56`](https://github.com/ShivaDevisetty/sarvam-maya-core/commit/c3a6b56) | 2026-10-27 | `feat(web): implement Web Push notifications and recurring subscription alert cron` | Implemented 100% free Web Push notifications (`PushSubscription` model, `public/sw.js`, `pushClient.ts`, `pushServer.ts`), secure daily Vercel cron at `/api/cron/recurring` dispatching alerts 3 days before renewal, and M3 `BillAlertsBanner.tsx`. |
| [`384e36e`](https://github.com/ShivaDevisetty/sarvam-maya-core/commit/384e36e) | 2026-10-27 | `feat(vault): implement native Prisma Vault store with AES-256-GCM server actions` | Built native Prisma `VaultItem` model, `20261027000000_vault_native_store` migration, AES-256-GCM server actions in `vaultActions.ts`, and updated Vault UI components. |
| [`203fd40`](https://github.com/ShivaDevisetty/sarvam-maya-core/commit/203fd40) | 2026-10-27 | `feat(expenses): implement client-side receipt downscaler and HEIC optimizer` | Implemented client-side receipt optimizer (`imageOptimizer.ts`) with HTML5 canvas proportional downscaling (max 1200px), `heic-to` dynamic conversion, and 0.82 quality WebP compression. |
| [`16a4a82`](https://github.com/ShivaDevisetty/sarvam-maya-core/commit/16a4a82) | 2026-10-26 | `feat: implement zero-API natural language expense parser and Cashew M3 Quick-Entry UI` | Implemented 100% offline natural language expense parser (`inAppParser.ts`) with amount, relative date, Cashew category keywords, merchant extraction, and currency conversion intent. Built authentic Cashew M3 Quick-Entry UI (`CashewQuickAdd.tsx`) with real-time chips, FAB, bottom sheet/dialog, and Prisma Server Action (`expenseActions.ts`). |
| [`13c181c`](https://github.com/ShivaDevisetty/sarvam-maya-core/commit/13c181c) | 2026-10-26 | `docs: record successful PROD pipeline deployment run 40431552977` | Recorded latest production deployment run in `GEMINI-ANTIGRAVITY.md`. |
| [`8bf4a23`](https://github.com/ShivaDevisetty/sarvam-maya-core/commit/8bf4a23) | 2026-10-26 | `feat: integrate OpenGym workout tracking in fitness module, 1-click demo login, and seeded dummy data guidance` | Integrated OpenGym strength tracking in Fitness (`openGymData.ts`, `WorkoutLoggerModal.tsx`, `WorkoutsHistoryTab.tsx`, `RoutinesTab.tsx`, `ExercisesTab.tsx`). Added 1-Click Demo Login button to `/login`, and added Budget Demo Data banner to `/budget`. |
| [`1284d4f`](https://github.com/ShivaDevisetty/sarvam-maya-core/commit/1284d4f) | 2026-10-26 | `docs: update GEMINI-ANTIGRAVITY.md with successful run 40422824804 and commit 2c681cf` | Recorded successful PROD pipeline deployment run 40422824804 and commit 2c681cf in tracking ledger. |
| [`a902cf6`](https://github.com/ShivaDevisetty/sarvam-maya-core/commit/a902cf6) | 2026-10-26 | `perf: optimize package imports and remove wildcard icon bundle to fix slow module compilation` | Added `optimizePackageImports` in `next.config.js` and removed wildcard `* as Lucide` in `lucide.tsx`, slashing dev cold compilation from 72s (6,129 modules) down to 11s (2,455 modules), with cached routes in 68ms. |
| [`2c681cf`](https://github.com/ShivaDevisetty/sarvam-maya-core/commit/2c681cf) | 2026-10-26 | `fix(prisma): add rhel-openssl-3.0.x binaryTarget for Vercel serverless functions` | Added AWS Lambda / Vercel engine target `rhel-openssl-3.0.x` to `schema.prisma`, resolving `PrismaClientInitializationError: Could not locate Query Engine for runtime rhel-openssl-3.0.x` (Digest 616938740). |
| [`e3f69d5`](https://github.com/ShivaDevisetty/sarvam-maya-core/commit/e3f69d5) | 2026-10-26 | `docs: add GEMINI-ANTIGRAVITY work log and complete commit ledger` | Created persistent tracking documentation `GEMINI-ANTIGRAVITY.md` with active tasks, delivered features, and commit history. |
| [`8c8a833`](https://github.com/ShivaDevisetty/sarvam-maya-core/commit/8c8a833) | 2026-10-26 | `Add rich dummy data, reports, docs, and images across app with <$10K constraint` | Bounded portfolio assets to ~\$9.5k, liabilities to ~\$1.6k, net worth to ~\$7.9k. Generated 23 real files (PDF, DOCX, CSV, JPG, MP4, ZIP), linked Vault IDs, added Budget Dummy Data modal with sample CSV importer. |
| [`7fa915e`](https://github.com/ShivaDevisetty/sarvam-maya-core/commit/7fa915e) | 2026-10-26 | `docs: align Cashew Pro feature descriptions with official upstream strings` | Aligned all Pro feature descriptions and modal text in `CashewFrame.tsx` directly with official Cashew upstream strings. |
| [`7479916`](https://github.com/ShivaDevisetty/sarvam-maya-core/commit/7479916) | 2026-10-26 | `feat: display activated Cashew Pro settings in a horizontal line` | Rendered activated Cashew Pro settings in a horizontal line above the frame with interactive modal dialog. |
| [`f9a0712`](https://github.com/ShivaDevisetty/sarvam-maya-core/commit/f9a0712) | 2026-10-26 | `feat: restore all Cashew More options and pages in horizontal Budget bar` | Restored all 12 Cashew More menu items in a horizontal navigation bar with postMessage deep-linking and fallback modal routes. |
| [`4ed548f`](https://github.com/ShivaDevisetty/sarvam-maya-core/commit/4ed548f) | 2026-10-26 | `feat: Cashew charts and fitness redesign, install Ponytail Antigravity skills` | Redesigned Fitness module in Cashew style, enhanced category charts, and installed Ponytail minimalist skills (`.agents/skills/ponytail*`). |
| [`9e3b8b7`](https://github.com/ShivaDevisetty/sarvam-maya-core/commit/9e3b8b7) | 2026-10-26 | `docs: update README with native Vault, WebAuthn, R2 receipts, and Flutter 3.24` | Comprehensive README documentation update detailing new native modules, security mechanisms, and mobile architecture. |
| [`e6b9d09`](https://github.com/ShivaDevisetty/sarvam-maya-core/commit/e6b9d09) | 2026-10-26 | `fix(ci): resolve strict type-check unused variables and Flutter CI version tag` | Resolved strict TypeScript unused variable warnings across Vault and image processing, fixed Flutter workflow CI version tag. |
| [`d3b95b1`](https://github.com/ShivaDevisetty/sarvam-maya-core/commit/d3b95b1) | 2026-10-26 | `feat(vault,expenses,mobile): Cashew UI styling, WebAuthn passkeys, R2 uploads, geocache proxy, JSON export` | Implemented WebAuthn passkey authentication, Cloudflare R2 encrypted receipt storage, geocaching proxy, and client data export. |
| [`09f560b`](https://github.com/ShivaDevisetty/sarvam-maya-core/commit/09f560b) | 2026-10-26 | `Restore Cashew to Budget; redesign Spending and Net Worth in Cashew style` | Reintroduced Cashew Flutter WASM runtime into Budget module, redesigned Spending and Net Worth modules with Cashew styling. |
| [`b562aa1`](https://github.com/ShivaDevisetty/sarvam-maya-core/commit/b562aa1) | 2026-10-25 | `Money plan, Phase 6: Retire Cashew iframe, remove GPL-3.0 assets, update documentation` | Replaced legacy GPL-3.0 iframe wrappers with clean architecture. |
| [`c9e8580`](https://github.com/ShivaDevisetty/sarvam-maya-core/commit/c9e8580) | 2026-10-25 | `Money plan, Phase 5: Settings › Money section with currency, exchange rates, and home preferences` | Added unified Money settings panel for currencies, exchange rates, and home display preferences. |
| [`23a58cb`](https://github.com/ShivaDevisetty/sarvam-maya-core/commit/23a58cb) | 2026-10-25 | `Money plan, Phase 4: Trim Net Worth to balance sheet, remove cashflow view` | Refactored Net Worth into clean balance sheet view. |
| [`6457d26`](https://github.com/ShivaDevisetty/sarvam-maya-core/commit/6457d26) | 2026-10-25 | `Money plan, Phase 3: Native Budget module with Cashew tabs, full-width corner-to-corner layout, /expenses redirect` | Full-width native Budget layout with Cashew tab navigation. |
| [`17118d1`](https://github.com/ShivaDevisetty/sarvam-maya-core/commit/17118d1) | 2026-10-25 | `Money plan, Phase 2: Prisma models for Budget and Goal, account linkage, drop legacy models` | Prisma schema upgrade adding Budget, Goal, and Account relation models. |
| [`99ee549`](https://github.com/ShivaDevisetty/sarvam-maya-core/commit/99ee549) | 2026-10-25 | `Money plan, Phase 1: ADR 0010, CurrencySelect, chart kit, CategoryPicker` | Created ADR 0010 and reusable chart kit components. |
| [`a62937a`](https://github.com/ShivaDevisetty/sarvam-maya-core/commit/a62937a) | 2026-10-25 | `Budget: native full-width organized views for Loans, Subscriptions, and Scheduled bills` | Native organized sub-views for Loans, Subscriptions, and Scheduled transactions. |
| [`e89e2d7`](https://github.com/ShivaDevisetty/sarvam-maya-core/commit/e89e2d7) | 2026-10-25 | `GEMINI.md: how to work here (no stopping, skip build folders, graphify first, project skills)` | Initialized Gemini/Antigravity operating rules and project guidance. |

---

## 5. Verification & Quality Assurance Runbook

Before committing or pushing any work, Gemini / Antigravity runs the full suite of checks:

1. **Type Checking:**
   ```powershell
   npm --prefix apps/web exec -- tsc -p apps/web/tsconfig.json --noEmit
   ```
2. **Palette & Color Token Compliance:**
   ```powershell
   npm run check:colors
   npm run check:palettes
   ```
3. **Cashew Integrity Check:**
   ```powershell
   npm run check:cashew
   ```
4. **Demo Data Regeneration (with < \$10k cap):**
   ```powershell
   $env:DATABASE_URL="postgresql://postgres:test@localhost:55432/smc"; npm run demo
   ```
5. **Git Push Protocol (HTTPS only, untracked backup workflow preserved):**
   ```powershell
   git push https://github.com/ShivaDevisetty/sarvam-maya-core.git feat/sarvam-maya-core
   ```

---

## 6. Production Deployments (Live)

| Pipeline Run | Trigger Date | Git Ref | Target Environment | Status & Notes |
|---|---|---|---|---|
| [`40438635813`](https://github.com/ShivaDevisetty/sarvam-maya-core/actions/runs/40438635813) | 2026-10-26 | `main` (`16a4a82`) | **PROD** (`sarvam-maya-core.vercel.app`) | **SUCCESS:** All 5 stages passed (Guard, Checks, Build & Tests, Neon Migration, Vercel Production Deploy). Deployed Step 2 zero-API natural language expense parser, Cashew M3 Quick-Entry UI, and Prisma Server Action. Live site responding with HTTP 200 OK. |
| [`40431552977`](https://github.com/ShivaDevisetty/sarvam-maya-core/actions/runs/40431552977) | 2026-10-26 | `main` (`38f12de`) | **PROD** (`sarvam-maya-core.vercel.app`) | **SUCCESS:** All 5 stages passed (Guard, Checks, Build & Tests, Neon Migration, Vercel Production Deploy). Deployed OpenGym fitness tracking, 1-Click Demo Sign-in, and seeded Neon database dummy data. Live site responding with HTTP 200 OK. |
| [`40422824804`](https://github.com/ShivaDevisetty/sarvam-maya-core/actions/runs/40422824804) | 2026-10-26 | `main` (`2c681cf`) | **PROD** (`sarvam-maya-core.vercel.app`) | **SUCCESS:** All stages passed (Guard, Checks, Build & Tests, Neon Migration, Vercel Production Deploy). Resolved Digest 616938740 by bundling `rhel-openssl-3.0.x` query engine. Live site responding with HTTP 200 OK. |
| [`40421124340`](https://github.com/ShivaDevisetty/sarvam-maya-core/actions/runs/40421124340) | 2026-10-26 | `main` (`c656373`) | **PROD** (`sarvam-maya-core.vercel.app`) | Initial PROD pipeline run. Configured secrets on GitHub PROD environment. |

