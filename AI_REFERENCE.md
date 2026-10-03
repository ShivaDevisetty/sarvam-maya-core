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
| `/dashboard` | **Home** | **Linear + Raycast** | [`app/src/components/mood/TelemetryHud.tsx`](file:///d:/Personal%20Dashboard%20-%20Raspberry%20Pi%205%20Build/pi-dashboard/app/src/components/mood/TelemetryHud.tsx), [`app/src/app/api/system/route.ts`](file:///d:/Personal%20Dashboard%20-%20Raspberry%20Pi%205%20Build/pi-dashboard/app/src/app/api/system/route.ts), keyboard shortcut badges (`⌘K`, `T`, `F`, `E`). |
| `/tasks` | **To-Do** (deadlines merged in, 2026-10-03) | **Apple Reminders × Notion** | `app/src/app/(dashboard)/tasks/page.tsx`: left sidebar = Reminders smart tiles (Today = due today + overdue, Scheduled = dated, Important, All, Completed; counts are open tasks) and **My Lists** (distinct `Task.list` values, colour from the name, open counts, "Add list" makes an empty list to add into). Right = Notion-style tables grouped by `whenGroup` in `lib/taskDates.ts` (Overdue / Today / This week ≤7d / This month ≤31d / Later / No date / Done, collapsed except in Completed); columns ✓ Name (click = `components/tasks/TaskEditor.tsx`), Due (`PlanDate` menu), List pill, Status pill (Overdue, Due today, Due soon ≤7d, Scheduled, No date, Done), Days left, ★, delete. Add bar keeps natural-language dates (`lib/quickAdd`) and the PlanDate menu; in Today/Scheduled an undated new task gets today. Drag-to-reorder only in the No date group (dated tasks sort by date). `?view=` / `?list=` open a view. API `/api/tasks` rejects blank titles and invalid dates. Checks: `npm run check:taskdates`, `check:quickadd`. |
| `/deadlines` | *(merged into To-Do, 2026-10-03)* | — | The page only redirects to `/tasks?view=scheduled`. Migration `20261003120000_deadlines_into_tasks` copied every deadline into `tasks` (id `dl_<id>`, category → list Bills/Documents/Subscriptions, else initcap, empty → Tasks). The `deadlines` table and `Deadline` model are kept untouched as a safety copy (drop in a later migration once confirmed). Home reminders (`components/mood/infoData.ts` `fromTasks`) read dated unfinished tasks; Ctrl+K has no separate "Add deadline" (its "Add task" takes a date); the backup CSV `csv/deadlines.csv` now lists dated tasks. The airport board, `/api/deadlines`, `lib/deadlineBoard.ts` and `LinearCycleProgress` were deleted. |
| `/expenses` | **Spending** | **Grafana panels, app look (2026-10-02)** | Overview tab = `components/expenses/ExpensesGrafana.tsx` on the Grafana kit `components/grafana/Grafana.tsx` + `grafana.module.css`, wrapped in `gs.dash`: the panels are the app's own light cards (palette tokens, 24px radius, `--shadow`, app font, follows light/dark mode). No Grafana logo, breadcrumb or dashboard bar: currency (USD / INR / Both) and month use the shell's normal header toggles like every other tab. Stats use the kit's `TINT` pastels (peach over average, mint under, lilac income, pink negative net); chart colours are the kit's `G` hex palette matching --success/--warning/--danger. Both repeats the panels per currency, never converted. Panels: Spent, Income, Net saved, Savings rate gauge, Income vs spending (6 months), Spending by category donut, Budgets bar gauge, Top merchants, Accounts. The kit is app-look only (dark Grafana theme, `Dashboard` and `Variable` removed); its colours are CSS vars (`--g-*`) mapped to palette tokens. **Sample data:** September 2026 has transactions tagged `sample` (note "Sample data") bringing spend to exactly $7,000 and ₹5,00,000; delete by that tag when real data goes in. Amount validation (expensesTypes `transactionSchema`, banking payments) checks 2 decimals with a float tolerance (79.99 was rejected before). |
| `/banking` | **Net Worth** | **Wallets + Grafana panels, app look (2026-10-02)** | Overview tab = `components/banking/BankingOverview.tsx`: the three animated wallets on top (`TripleWalletShowcase.tsx` → `InteractiveWallet`: credit cards, debit/bank accounts, everything else = investments + cash + loans mapped to card rows), then the Grafana kit panels as the app's own light cards. No logo/breadcrumb/dashboard bar; currency (USD / INR / Both) is the page header toggle (shown on Overview and Cashflow). Stats on `TINT` (Net worth, Assets, Liabilities, Investments, Cash on hand), net worth/assets/liabilities time series from snapshots, asset-mix donut, card utilization and loans-paid bar gauges, cashflow with people, "Everything you track" table, Coming up, Recent documents, Security. With Both: a converted "all currencies" row (Frankfurter rate, `useFx`) with an app-style INR/USD "converted to" toggle. |
| `/fitness` | **Fitness** (logging only, 2026-10-03) | **Withings Health Mate** | `app/src/app/(dashboard)/fitness/page.tsx` + `components/fitness/LogForms.tsx`. Teal weight band (latest kg, change since the current diet started or over the range, latest body fat, 1M/3M/1Y/All) with an SVG line (stretched, non-scaling stroke; dots and labels are HTML) and diet periods shaded orange; buttons Log weight · Upload DEXA · Upload blood report · Diet · Add note; a **Current diet** card (kcal/day, from → to, day n of N, progress, attached plan, started-at vs now weight, Edit, End diet = last day yesterday, or delete if it started today); then one timeline newest first by month: weigh-ins (BodyMeasurement via `/api/fitness/body`), DEXA scans (DexaScan + files with ownerRef `dexa:<id>`), reports (HealthDocument; open inline via `?inline=1` for PDF/images only), diet started/ended, notes. Weigh-ins >15% off the median of their 3+3 neighbours are flagged "looks off" and left out of the graph (`lib/fitnessLog.ts`, `npm run check:fitness`). New tables (migration `20261003150000_fitness_diet_notes`): **DietPhase** (`/api/fitness/phases`: kcalPerDay 500–10000, startDate, endDate?, notes; a new diet ends the running one the day before; its plan is a HealthDocument with ownerRef `diet:<id>`, removed with it) and **FitnessNote** (`/api/fitness/notes`). Workouts, Daily log, Goals, the meal plan and the Overview are no longer shown; their tables and `/api/fitness/[section]` stay (data kept). Deleted: FitnessOverview, AppleActivityRings, HydrationWave, DietPlanView. **Files (2026-10-03):** every upload (DEXA, blood, diet plan) is saved with `saveUpload` into **Files › Fitness** (`FITNESS_FOLDER`; PDFs on the Documents shelf, photos on Photos) and `HealthDocument.fileId` links it (unique, `onDelete: Cascade`, migration `20261003170000_health_docs_in_files`). GET `/api/fitness/documents` first runs `adoptLegacyHealthDocs` (moves pre-Files uploads from `<storage>/<user>/fitness` into Files once, per-user in-process lock) and leaves out docs whose file is in the Trash. Opening redirects (relative 307) to `/api/files/<fileId>?inline=1`. Deleting a report in Fitness moves its file to Files › Trash (restore brings it back; deleting it for good removes the row by cascade); deleting a diet/DEXA/weigh-in uses `removeHealthDocs` (trash files, drop rows). `removeDocuments` in bankingServer is Banking-only now. A "Files › Fitness" link sits in the action bar. |
| `/trips` | **Travel** (lifetime places, not dated trips) | Map-first | `app/src/app/(dashboard)/trips/page.tsx`: lifetime stats (places, visited, countries of 195, 6 world regions), Leaflet map (`components/trips/TripMap.tsx`, OpenStreetMap tiles; dark mode inverts the tile pane via `.trip-map` in globals.css; CARTO tiles now need a key) with pins by status (Dream sky-blue, Planned amber, Visited green; must-see has a dark ring). **Click the map to add a place**: `GET /api/trips/reverse` (Nominatim reverse) pre-fills it. Cards (`DestinationCard.tsx`): flag (`GET /api/flags/<cca2>`, SVGs from the bundled world-countries data), status, must-see heart, category, notes, up to 10 links (http/https only), 'About <country>' facts (capital, region, currency, languages, area) from `lib/countries.ts` (world-countries / mledoze, ODbL, offline; REST Countries now needs an API key), Plan it / Been there. Filters (status, must see, kind), sort, search. Model: `Trip.status` dream/planned/visited, `favorite`, `category`, `links[]`, `countryCode`, dates optional. |
| `/notes` | **Notes** (2026-10-03) | **Apple Notes look, Bear brain** | `app/(dashboard)/notes/page.tsx` + `components/notes/NoteEditor.tsx`. Three panes: folders (All Notes, Pinned, Recently Deleted) and #tags with counts; list grouped Pinned / Today / Previous 7 Days / Previous 30 Days / month (`groupOf`) with date + preview + #tags, search, new-note pencil; editor with Apple toolbar (checklist, bullet, bold, pin, delete), date line, big title, #tag chips (+ tag, Enter/comma/space adds, Backspace removes), body shown formatted and edited as plain text on click: `[ ] `/`[x] ` checklist (tick in the formatted view saves), `- ` bullet, `# ` heading, `**bold**` (`lib/notesFormat.ts`, `npm run check:notes`). Autosave 600 ms after typing via PATCH `/api/notes/[id]` (title, content, tags, pinned, deleted true/false). Note gained `pinned` and `deletedAt` (migration `20261003210000_notes_pin_trash`); Recently Deleted keeps a note 30 days (purged on GET), Restore / Delete now. Backups and exports skip deleted notes. Accent colours: #ffd60a / #a87900 (Apple yellow), fine in dark mode. |
| `/files` | **Files** | **macOS Finder + Windows Explorer** | Main view: storage bar and 4 shelf cards (Photos, Videos, Documents, ZIP), each with an animated + Add that uploads straight into that shelf. `/files?cat=PHOTO|VIDEO|DOCUMENT|ZIP` opens a shelf (add `&folder=<name>` to open a folder in it: `FileRecord.folder`, shown as folder tiles above the shelf's loose files; uploads made inside a folder go into it; duplicates keep the folder) (`components/files/CategoryView.tsx`): drag-and-drop upload box (the user's uiverse cloud design: `.file-upload-*` classes in `globals.css`, greys mapped to palette neutrals; that shelf only; wrong types rejected with a message), Explorer-style Sort (Name, Date modified, Type, More > Size, Asc/Desc, Group by) and View (8 layouts, Details/Preview pane, file name extensions, item check boxes) remembered per shelf in localStorage, and a viewer (`FilePreview.tsx`) for photos, videos, audio, PDF, text and ZIP contents. iPhone HEIC photos show in any browser: Safari natively, others converted in the page by the `heic-to` library (lazy-loaded, nothing converted on the Pi); RAW/AVI and similar show a "Save to open" message. Uploads open the data-packets popup (`UploadProgress.tsx`, `.up-*` styles): real XHR progress, then "<Type> transferred successfully". Files can be hidden (`FileRecord.hidden`, View > Show > Hidden items) and duplicated (`POST /api/files/<id>/duplicate`, "name - Copy.ext") from each file's ⋯ menu. Animated buttons (Add, Add files, Save, Delete with confirm, Copy link) and the upload box are `FxButtons.tsx` + `.fx-*` in `globals.css`. Shelf rules live in `lib/fileKinds.ts` (shared with the API). API: `POST /api/files` takes an optional `category` and validates every file; `GET /api/files/<id>` streams with Range support, `?inline=1` shows safe types sandboxed, `?list=1` lists a ZIP. |
| `/identity` | **My IDs** | **Azure portal × Checkmarx (2026-10-02)** | `app/src/app/(dashboard)/identity/page.tsx` + `components/identity/*` (own `identity.module.css`: Fluent tokens, #0078D4, Segoe UI, dark variant). Each document is a "finding" (`lib/identityFindings.ts`, `npm run check:identity`): High = expired, Medium = expires within 90 days, Low = no expiry date, Info = never expires, Passed = valid; `remediation()` gives type-specific advice. List: breadcrumb, command bar (Add, Scan, Refresh, Export to CSV, Open in Files, Delete selected), severity tiles (click to filter), filter pills (Severity, State) + search, table sorted most urgent first. `DocumentBlade.tsx`: Azure blade with Overview (Essentials, validity path Issued → Today → Expires, Remediation, proofs), Proofs, Activity log (`GET /api/identity/<id>/activity`, from `activity_logs`, never the number), Properties, Notes; Edit (blade command bar, or the Edit button on each list row) turns Essentials into a form; while editing the command bar shows Save / Discard changes, and nothing saves until Save. A new document shows only Overview until its first save. `IdentityRecord.reviewState` = State (To verify / Renewal in progress / OK / Not applicable, null = automatic; PATCH resets it when the expiry changes). Document-type icons: `DocTypeIcon.tsx`, glossy gradient tiles like the Files shelf icons. Proofs as before: `POST /api/identity/<id>/proofs` into Files › My IDs. **Column filters:** every header has a funnel (`components/identity/ColumnFilter.tsx` with `Checks`/`Radios`, also used by Contacts): Severity and State multi-select with counts (shared with the tiles and pills; a tile click selects only that severity, pills show "N selected"), Name/Finding contains, Number has/none + last-4 match (only the last 4 are ever matched, as only they are shown), Expires (expired, within 30/90 days, 90+ days away, no expiry date, never expires), Proofs has/none; "Clear filters" resets all. |
| `/calendar` | **Calendar** | **Outlook week view** | `app/src/app/(dashboard)/calendar/page.tsx`: toolbar (Today, prev/next, range title, Day / Work week / Week / Month, New event), left pane with two `MiniMonth`s, "My calendars" layers (Calendar, United States holidays, India holidays, Observances; remembered in localStorage `calendar.layers`) and Upcoming holidays. `components/calendar/TimeGrid.tsx`: day/week grid, all-day row, 48px hours, opens at 7:30 AM, red now-line, overlapping events side by side (`layoutDay` in `lib/calendar.ts`), click an empty slot to add an event there. `MonthGrid.tsx`: 6-week grid, 3 chips then "+N more". Holidays: `GET /api/holidays?year=` merges Nager.Date (US; state-only days = observance) and Google Calendar's public "Holidays in India" iCal feed (no key; Nager has no India), cached a day, `failed` lists a source that didn't load. `EventForm` sends ISO times (the old form showed/saved UTC, 5.5 h off). Seeds use the home time zone: `DASHBOARD_TZ` (default `America/Chicago`, where this laptop is) in `prisma/demoData.ts`, `-05:00` in `prisma/seed.ts`; the container runs in UTC. Check: `npm run check:calendar`. |
| `/settings?section=credits` (old `/used-repos` redirects) | **Settings › Credits** | **GitHub repo window** | `app/src/components/UsedReposView.tsx`: rendered inside Settings as the Credits section (no page header of its own): one dark GitHub-style window (owner/repo header, All / Implemented / Reference tabs, PR-style rows) with a spinning glow border in the palette accents (`.rw-*` classes in `globals.css`). The repo list is the `REPOS` array in that file. |
| `/settings` | **Control Center & Settings** (2026-10-03) | **Apple macOS Sequoia (System Settings × Control Center)** | `app/src/app/(dashboard)/settings/page.tsx`: macOS Sequoia window frame with traffic lights (`red`, `yellow`, `green`), Apple ID-style account tile at the top of the sidebar, categorized menu items with vibrant macOS colored icon chips (`#007aff`, `#af52de`, `#ff3b30`, `#ff9500`, `#34c759`, `#5ac8fa`, `#5856d6`, `#8e8e93`), grouped inset cards with smooth hairline dividers (`MacCard`, `MacRow`, `MacToggle`, `MacField`, `MacSelect`, `MacSaveButton` in `components/settings/MacControls.tsx`). Top-right **Control Center** button opens the floating `QuickControlCenter.tsx` popover with live Raspberry Pi 5 SoC telemetry (`/api/system`: 42°C thermal zone, fan RPM, RAM %, CPU load), instant Dark Mode switch (`applyPalette`), Quiet Focus/DND toggle, interactive CPU Governor slider (Powersave, Balanced, Performance), and quick links to Storage/Security/Sign-out. Design directions and mockup preserved at `docs/reference/settings-control-center.html`. |
| `/contacts` | **Contacts** | **My IDs (Azure) frame (2026-10-02)** | `app/src/lib/contactSections.ts` (fields, next birthday/anniversary), `app/src/app/api/contacts/route.ts` (FAMILY permission via `lib/contactsServer.ts`, list capped at 5000), The page (`app/(dashboard)/contacts/page.tsx`) reuses `components/identity/identity.module.css` (Azure frame): command bar (Add contact, Import .vcf, Export .vcf, Refresh, bulk Delete), five filter tiles (All, Birthdays next 30 days, Anniversaries next 30 days, Not in touch 90+ days, No phone or email; each tile also sets the sort), search + Relationship pill, table whose headers each have a funnel filter (`components/identity/ColumnFilter.tsx`, shared with Identity, a viewport-fixed panel closed by Escape/outside click/scroll; `.colBtn`/`.colOn`/`.colPop` in identity.module.css): Name contains, Relationship multi-select with counts (the pill shares it and shows "N selected"), Phone/Email has/none + contains (phone also matches digits across spaces), Next birthday 7/30 days/this month/has/none, Last in touch within 30/90, 90+, never; they combine with tiles and search and "Clear filters" resets all. Table with initials avatar coloured by relationship, and `components/contacts/ContactBlade.tsx` (Overview with Essentials, Coming up nodes, a Suggestion; Edit/Save/Discard; Call/Email links; Mark in touch today = PATCH lastContacted; Notes; Properties; "Year not known" checkbox for birthdays). `contactSections.ts` keeps the field config for API validation plus `contactDate`/`daysSince`/`when`. It no longer uses `SectionView`. **.vcf import/export (2026-10-02):** header buttons on the page; `api/contacts/vcf` GET = all contacts as one vCard 3.0 download, POST = the file as the request body (25 MB, 5000 cards max), saved straight away with a result line. Parser/writer `lib/vcard.ts` (no library; `npm run check:vcard`): iPhone 3.0 and Android 2.1 quoted-printable, folded lines, photos skipped; first phone (mobile first) and email go in the fields, extras into notes; anniversary from ANNIVERSARY/X-ANNIVERSARY, Apple `X-ABDATE` + `_$!<Anniversary>!$_` label, or Android `X-ANDROID-CUSTOM contact_event` type 1 (export writes the Apple and Android forms); CATEGORIES matching a relationship sets it, else Other. Duplicates are skipped (same last-10-digit phone or email; with neither, same name), so re-importing is safe. Year-less birthdays are stored in `NO_YEAR` = 1904 (dates must be ≥1900; leap year for 29 Feb): `nextOccurrence` returns `years: null`, SectionView shows "29 Feb", export writes `BDAY:--MM-DD`. |

**Shared record engine.** Banking, Fitness (Workouts, Body, Daily log, DEXA, Goals) are driven by field configs (`lib/bankingSections.ts`, `lib/fitnessSections.ts`; Contacts uses `lib/contactSections.ts` only for API validation) rendered by one component, `components/banking/SectionView.tsx`, with shared validation in `lib/bankingServer.ts` (`cleanBody`, `toDto`). Add a section by adding a config, not a new page.

---


### Sidebar & module names (2026-10-03)
`components/sidebar/nav-config.ts` is one **flat list**: every module is a link with its own icon, grouped by small non-clickable headings (`{ heading: true }`), no collapsible groups, no "soon" items. Folded, headings become thin dividers and hovering an icon shows its name. Searching the nav hides headings. Order and names (route ids and URLs unchanged):
**Home** (/dashboard) · PLAN: **Calendar**, **To-Do** (/tasks; deadlines live here as dated tasks), **Notes**, **Fitness** · MONEY: **Spending** (/expenses), **Net Worth** (/banking) · PEOPLE & PLACES: **Contacts**, **Travel** (/trips; the page calls the list a bucket list) · DOCUMENTS: **Files**, **My IDs** (/identity) · bottom: **Vault** (name kept on purpose), **Settings** (one link).
Settings sections: Profile, Preferences, Notifications, Appearance, Privacy & Security, Data & Storage, Users & Access (admin), **Credits** (the old Used Repos page; `/used-repos` redirects to `/settings?section=credits`). Inner renames: Spending tab Accounts → **Paid from**; Net Worth tabs Cash & Wallet → **Cash**, Cashflow → **Owed & Lent**, Financial Documents → **Statements**; Fitness DEXA scans → **Body scans**, Health documents → **Documents**; Files ZIP shelf → **Archives**; Notes/Deadlines jargon replaced (New note, New deadline, All, Due today, Notes, Loading…). The command palette uses the same names, with the old names as search keywords. The identity proofs folder is now **My IDs** (migration `20261003090000_rename_identity_folder` renamed existing rows; `IDENTITY_FOLDER` in lib/identityTypes.ts).
**Habits removed (2026-10-03):** the page, `/api/habits`, the Home "Habits Today" pill, the palette entry and the HABITS notification option are gone; Fitness sits under PLAN. The `Habit`/`HabitLog` tables and their rows are kept (unused) in case they are wanted back.


### Module uploads live in Files › Records (2026-10-03)
Every upload made inside a module is a real Files entry stored on the **Documents shelf** (category DOCUMENT), in the module folder from `lib/moduleFolders.ts` (`MODULE_FOLDERS` / `RECORDS`: My IDs, Fitness, Net Worth, Spending), **images included**, so module files never mix into the Photos gallery. The Files home shows them as their own **Records** section (animated filing-cabinet `components/files/RecordsIcon.tsx` + `records.module.css`; one tile per module folder with its ModuleIcon and count), not inside Documents (`isRecord()` excludes them from the Documents shelf, its folders and counts; the storage bar has a Records slice). `/files?records=<folder>` opens one (`CategoryView` with `record`: breadcrumb Files › Records, module icon, no upload zone, a note linking to the module because files added there stay linked to their entry). Module links (My IDs "Open in Files", the proof folder, Fitness "Files › Records › Fitness") use `recordsHref()`. The compressed-files shelf is labelled **Zips**. The four shelf icons and RecordsIcon also animate when their Files tile (Tailwind `group`) is hovered. `saveUpload(..., { shelf: "DOCUMENT" })` stores them so; `shelfOf()` in `lib/fileKinds.ts` keeps a stored DOCUMENT on Documents when listing (everything else is still worked out from name/type, which also places archives and Vault shortcuts). Viewers draw pictures with `isImage()` (FilePreview) instead of checking the shelf. Paths: My IDs proofs (`/api/identity/[id]/proofs`, linked by identityRecordId), Fitness reports/diet plans (`HealthDocument.fileId`), Net Worth statements and record documents (`FinancialDocument.fileId`, `/api/banking/documents`: list adopts old uploads from `<storage>/<user>/banking` once via `adoptLegacyDocs`, opens by redirecting to `/api/files/<id>`, delete = Files Trash, record delete = `removeModuleDocs`), Spending account logos (`/api/files` POST with `folder=Spending&shelf=DOCUMENT`). Shared helpers: `lib/moduleDocs.ts` (`saveModuleFile`, `adoptLegacyDocs`, `removeModuleDocs`, `notTrashed`). Migration `20261003190000_module_files_in_documents` moved existing My IDs/Fitness images and logos onto Documents. Not stored in Files on purpose: Contacts .vcf import, backup import, "Scan receipt" (OCR only), Vault attachments (Vaultwarden).

## 2a. Theme, Colour & Visual Style (applies to every module)

**Visual style: macOS Sequoia Glassmorphism (Vibrancy) + Flat Design 2.0 (semi-flat) + Soft Rounded UI style, with a vertical outline-icon rail (orange active state), and Liquid Glass only for floating layers (popovers, toasts, modals).**
* Surfaces are flat and follow the palette/theme, lifted by soft double shadows (dark bottom-right, light top-left) mixed from the background, plus a hairline edge and a faint top-left sheen. Tokens: `--neu-sm / --neu-md / --neu-lg` (raised), `--neu-inset` (inputs, tracks), `--neu-pressed` (pressed). Tailwind `shadow-sm/md/lg/xl/inner/pressed` map to these, so use the classes, not arbitrary shadows.
* Inputs, selects and textareas are pressed in automatically. `bg-accent` buttons get a top-lit gradient and an accent-tinted shadow. `bg-surface` cards carry the sheen (`.sheen` for tinted cards).
* **Liquid glass** (`.liquid-glass`, sidebar-tinted `.liquid-glass-sb`) is ONLY for layers that float over other content: Quick Control Center popover, command palette (⌘K), modal dialogs, collapsed rail flyouts, phone menu button. Never on in-page cards, never stacked.
* The navigation rail (`components/Sidebar.tsx`, `.sb-glass`) features macOS Sequoia Glassmorphism (Vibrancy: `backdrop-filter: blur(28px) saturate(180%)`), native macOS traffic lights (`red`, `yellow`, `green`) in the header, vertical outline icons, and a high-contrast **Orange active state** (`#ff9500` / `.sb-pill` with glowing orange aura and left indicator bar). In collapsed mode, it acts as a sleek 72px vertical outline-icon rail with floating Liquid Glass tooltips.
* Sidebar footer: name and photo come from the database each request (`User.name`, `User.profilePhotoUrl`; layout passes them), not the sign-in token, so Settings changes show at once. Settings › Account has two pickers (`components/settings/PhotoPicker.tsx`): **Logo** (`User.profilePhotoUrl`, sidebar footer next to the name) and **Profile photo** (`User.brandPhotoUrl`, the top badge next to "Personal Dashboard"; empty = the letter P). After choosing, an Adjust step (drag, zoom slider/wheel, arrows and +/-, Reset) saves the framing in the URL fragment (`#z=1.60&x=-0.20&y=0.35`, `lib/photoFrame.ts`, check: `npm run check:photoframe`); `components/ui/FramedPhoto.tsx` renders it everywhere. The original file is never cropped. Each picks any picture from Files › Photos (and its folders) and saves `/api/files/<id>?inline=1`; the settings API only accepts the account's own photos or `/avatars/*.webp|png|jpg`. The sidebar falls back to the initial if the photo is gone. Built-in crest: `app/public/avatars/shiva-crest.webp` (public files are served only if present at build time).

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
* Cards with a fixed dark background (Expenses summary, To Do cycle bar, dashboard artwork) use white/fixed light text (`text-white/60`, `text-[#F4ECDD]/80`), never `gray-*`, `muted` or `accent2`: those follow the palette and go dark-on-dark in light palettes. `accent2` is dark in several palettes, so don't use it as text on dark surfaces. `bg-tint-lilac` / `tint="lilac"` is a faint wash of `--accent`.

**Motion and interaction (checked with the UI UX Pro Max skill, `.claude/skills/ui-ux-pro-max`).**
* framer-motion 13. Presets in `lib/motion.ts`; `ease` values need `as const` (v13 types reject a plain string). `components/MotionProvider.tsx` wraps the dashboard layout in `<MotionConfig reducedMotion="user">`, so don't add per-page MotionConfig. `globals.css` also stops CSS animations/transitions under `prefers-reduced-motion: reduce`.
* Clickable things show the pointer cursor (global rule in `globals.css`). Small controls (20px checkboxes, text-link buttons, chips) get the `.hit` class: an invisible 6px ring that takes the click, so targets meet the 24px WCAG 2.2 minimum without changing their look. Only on buttons/links, never on plain text (the ring would swallow clicks on neighbours).
* Audit bar (all pages, 1440px and 375px): no console errors, no horizontal scroll, every control labelled, every image has alt, no emoji icons. Deliberate exceptions: 10px uppercase labels/badges, calendar event blocks (height = duration), inline text links.

**Round 3 features (all offline-capable, nothing sent to a cloud service).**
* **Net worth in one number**: `lib/fx.ts` gets USD-based rates from Frankfurter (ECB, no key) at most every 6 h and stores the last ones in `FxRate`, so it still converts when the Pi starts offline (marked "last known rate"). `GET /api/fx`; browser side `lib/useFx.ts` (`total`, `rateNote`). Dashboard info bar shows "Net worth" converted (tap to switch ₹/$, remembered in localStorage `dash.netWorthIn`); Banking > Both shows a "Total net worth · all currencies" card. Per-currency cards stay exact.
* **Plain-English quick add** (chrono-node, English only, in the browser): `lib/quickAdd.ts` (`parseQuickAdd`, trailing "!" = important; check: `npm run check:quickadd`). To Do's add bar shows the understood date; Ctrl+K offers "Add task / event / deadline" when the text has a date and fires `quickadd:created`. Task due dates are date-only (UTC midnight) and display with `timeZone: "UTC"`.
* **Scan instead of typing** (Tesseract.js in the browser, `lib/ocr.ts`; engine + English data served from `public/tesseract/`, copied by `scripts/copy-tesseract.cjs` before dev/build and git-ignored). `components/ui/ScanButton.tsx`. Parsers in `lib/scan.ts` (passport MRZ first, labelled dates, PAN/Aadhaar/licence numbers; receipts: total not subtotal, date, merchant, currency; check: `npm run check:scan`). Identity no longer has a scan button (removed 2026-10-02 at the owner's request; `parseIdDocument` stays in lib/scan.ts with its checks, unused, in case it comes back). Expenses > Add: "Scan receipt" fills the form.
* **Drag to reorder** (framer-motion Reorder): To-Do tasks without a date, by grip or arrow keys on the grip. `Task.position` (null = automatic order); `PATCH /api/tasks` with `{ order: [ids] }`.
* **Motion**: `components/ui/CountUp.tsx` (numbers count up when they come into view; reduced motion shows the final value) on the dashboard, Expenses hero, Banking net worth and Trips stats. Files: photos zoom from the grid into the viewer (shared `layoutId` `photo-<id>`, only on the main grid thumb).
* **Charts** (`components/charts/StyleChartCard.tsx`, hand-made SVG; Recharts is installed but unused): at most 6 parts (5 + "Other"), legend rows focusable and highlight their slice (the centre shows it), real screen-reader summaries, and a "Table" toggle on every chart card.
* **Checks before pushing**: `npm run audit:ui` (`scripts/ui-audit.mjs`): every page except the Vault at 1440 and 375 px plus a cold-cache performance table; fails on console errors, sideways scroll, unnamed controls, missing alt, very slow pages. Signs in with `AUDIT_EMAIL`/`AUDIT_PASSWORD` from app/.env (a dev account). `npm run hooks:install` puts it in `.git/hooks/pre-push` (skips itself when the app isn't running). graphify's own `graphify hook install` refreshes the code graph after each commit.

**Activity buddy.** 46px in the sidebar footer. Wears one of 29 outfits, all unlocked: names, groups (Everyday / Festivals / Achievements) and festival dates in `lib/buddyOutfits.ts` (check: `npm run check:buddy`), drawings in `components/buddy/outfits.tsx` (fixed bright colours so they show on dark sidebars). Automatic mode rotates Everyday + Achievements every 5 minutes and wears the festival outfit on its day (fixed dates, or Diwali/Holi from the India holiday feed via `/api/holidays`). The choice is saved to the account (`User.buddyOutfit`, null = automatic) from the buddy's click menu or Settings › Account basics › Buddy (`components/settings/BuddyPicker.tsx`); both stay in sync on the page (`buddy:outfit` event). Mood reactions apply on top of any outfit. `components/buddy/`: a small SVG character in the sidebar footer whose mood follows real `/api/` requests (thinking on slow requests, happy after saves, worried on failures, sleeping at night or when idle). It wraps `window.fetch` once and passes every request through unchanged; `/api/system` and `/api/auth` are ignored.

---

* **Module icons (2026-10-02):** `components/icons/ModuleIcon.tsx` + `moduleIcon.module.css` draw illustrated, animated tiles in the style of the Files shelf icons (glossy gradient tile, small scene; hover lifts/tilts with a coloured glow, shine sweep and moving parts: calendar page flips, pencil writes, heart beats, coin drops, plane flies, safe dial spins, gears turn…). Used for page headers through `IconChip`. The sidebar deliberately does NOT use them (the user wanted it professional): `components/icons/SidebarIcon.tsx` shows the plain line icon (AppIcon) with a small per-icon hover motion (heartbeat, radar sweep, coin flip, gear turn…; rows carry the global class `mi-host`). Page headers use them through `IconChip` (any icon with `hasModuleIcon(name)` renders the tile; others keep the tinted chip). Small action icons still go through `AppIcon` and the Settings › Appearance › Icons style. To add a module icon: a `Kind` + scene in `ModuleIcon.tsx`, map its IconName in `BY_NAME`, colours in `TILE`, motion classes in the CSS (always inside the hover + no-reduced-motion media query).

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

**Two admins, no other roles (2026-10-02).** `Role` has only ADMIN; the per-module permission model (`module_permissions`, `ModuleAccess`, nav `permissionKey`/`adminOnly`) is gone. Every route checks `isAdmin(role)` (`lib/auth.ts`); Admin_Backup still works on Administrator's data via `dataOwnerOf`. `lib/audit.ts`: `audit(actorId, area, action, target, details)` writes `audit_logs` (who did it; null = scheduler) and `leavesAnAdmin()` guards anything that could remove the last admin. `lib/jobs.ts`: background jobs (`jobs` table, one lane at a time, progress, pause when a drive is unplugged); `lib/scheduler.ts` + `src/instrumentation.ts` start timed tasks; handlers register in `lib/storage/register.ts`. `lib/drives.ts`: boot / Drive A / Drive B, connected only when `.pi-dashboard-drive` exists, warning 85 %, critical 95 %, SMART from `/host-stats/smart-<id>.json` written by a host timer. Dev stand-ins: `./drives/a`, `./drives/b` (git-ignored). The app image has restic, rclone, sqlite and pg_dump.

**Data & Storage (2026-10-02, DATA_STORAGE.md).** Settings › Data & Storage (`components/storage/*`, API `api/storage/*`, guard `lib/storage/guard.ts`: `storageUser()`, `passwordMatches()` for re-entry; every change goes to `audit()`). Overview (`lib/storage/usage.ts`), backends (`lib/storage/backends.ts`: local drive folders or rclone remotes, credentials sealed with `fieldCrypto`, `FileRecord.backendId`; uploads routed by `defaultBackends` in `fileStore.saveUpload`), uploads (`storage_settings`: size, types, compression, thumbnails `lib/storage/thumbs.ts`, `/api/files/<id>?thumb=1`), backups (`lib/storage/backup.ts`: restic repo on another drive (boot -> B, or A while B is unplugged), pg_dump + notes Markdown + Vaultwarden SQLite `.backup` staged, `backup_runs`, retention, optional cloud copy via restic+rclone, restore = pre-restore backup then pg_restore --single-transaction + migrate deploy, Vault staged as `/vw-data/restore-*`; schedule maths `lib/storage/schedule.ts`). Cleanup (`lib/storage/trash.ts`): Files DELETE sets `FileRecord.deletedAt` (every file query must filter `deletedAt: null`), trash auto-empties after `trashDays`; duplicate finder job hashes into `sha256`. Export/import (`lib/storage/exportImport.ts`): zip of CSV (per-currency subtotals) + Markdown notes + JSON per model from Prisma DMMF (denylist: accounts, logs, storage, vault, FxRate); import adds missing ids only. System card reads /proc and `/host-stats/system.json`; audit log viewer `api/storage/audit`. `POST /api/admins/reset` resets the OTHER admin (password re-entry + typed name). Job registry lives on globalThis (instrumentation and routes are separate bundles). Checks: `npm run check:storage`, `npm run check:storage-api`.

**Password Vault (2026-10-02, VAULT.md).** CyberArk-style UI (`/vault`, `components/vault/*`, own `vault.module.css` palette: white, blue #1C4F9C, IBM Plex) on Vaultwarden 1.37.3 (data on Drive A). The app never touches Vaultwarden's database: `lib/vault/bw.ts` calls `bw serve` (Bitwarden CLI), one container (`bw-admin` :8087, Administrator's Vaultwarden account, shared by both dashboard admins; each must enter that master password, tracked per admin in `session.ts`) sharing the app's network namespace, so loopback only. (`bw-backup` was removed 2026-10-02.) Routes `api/vault/*` go through `lib/vault/guard.ts`: `vaultUser()` (admin + unlocked + not idle 10 min) and `secretGate()` (reason, then the Argon2id view password) before any secret. Postgres holds only `vault_activity`, `vault_meta`, `vault_view_secrets`, `vault_files` (Files › Documents › Vault shortcuts, `providerPath` `vault:<item>/<attachment>`, 409 from `/api/files/<id>`). Type / 2-step / policy are item custom fields `pd_*` (`lib/vault/model.ts`). Risk (`lib/vault/risk.ts`, `npm run check:vault`) is computed in memory on unlock/sync/change (`lib/vault/session.ts`) and kept as levels only. Monthly export (`lib/vault/export.ts`, `api/vault/export`, `components/vault/ExportDialog.tsx`): xlsx-populate workbook encrypted with the view password, downloaded and optionally emailed (`lib/mail.ts`, nodemailer, SMTP_* env) or saved to a backend; due from the 1st (`vault_activity` action `monthly-export`), shown in the info bar. Idle lock = scheduler task in `lib/storage/register.ts`; sign-out locks via NextAuth `events.signOut`. End-to-end API check: `npm run check:vault-api`. Check-out/check-in, Connect and Last Verified were removed at the user's request (2026-10-02). After the app container is recreated: `docker compose up -d --force-recreate --no-deps bw-admin`.

1. **Hardware & Resource Limits**:
   * Total RAM allocated on Pi 5 is 8 GB; budget ~1.7 GB total for OS + app stack.
   * Prefer lightweight CSS/SVG animations over heavy canvas or WebGL libraries.
   * Blur and glass effects must run smoothly on low-power client devices.

2. **Security & Data Ownership**:
   * Every API route handler in `app/src/app/api/` must call `getServerSession(authOptions)` and check `isAdmin(role)`.
   * Scope queries with `dataOwnerOf(session.user.id)`. Two ADMIN accounts share one set of data: Administrator (`admin@dashboard.local`) and Admin_Backup (`backup_admin@dashboard.local`, whose `dataOwnerId` points at Administrator). Per-account things (profile, password, preferences, palette, reveal-password checks) use the signed-in account's own id.
   * Locked banking fields are AES-256-GCM encrypted with `FIELD_ENCRYPTION_KEY` (in `.env`); never print or regenerate that key.
   * Password vault credentials live **strictly** in Vaultwarden; **never** create Prisma models for vault secrets (passwords, history, attachment contents). The vault_* tables hold only reasons, activity, changed-by and the view-password hash.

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
npm run check:calendar   # holiday feed parser + overlap layout
npm run check:quickadd   # plain-English dates
npm run check:scan       # OCR text parsers (IDs, receipts)

# 4. Whole-app UI + performance check (needs the app running; also the git pre-push hook)
npm run audit:ui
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
