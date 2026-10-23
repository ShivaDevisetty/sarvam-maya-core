# Personal Dashboard

Self-hosted dashboard (Next.js App Router + TypeScript + Tailwind, PostgreSQL + Prisma, NextAuth, Vaultwarden, Caddy, Docker Compose). Runs on a laptop now and deploys unchanged to a Raspberry Pi 5 (8GB). Application code lives in `app/`. See `README.md` for setup.

Bias toward caution over speed. For trivial tasks, use judgment.

## Target Platform: Raspberry Pi 5 (8 GB, ARM64)

The Pi is the final home for this app. It isn't ready yet, so development happens on a Windows laptop (amd64, Docker Desktop). Everything built now must migrate to the Pi cleanly. Before adding or changing anything, ask "will this run well on the Pi?".

- **Memory budget:** about 1.7 GB on the Pi (OS ~0.7, app in production ~1; estimate) out of 8 GB, so there is real headroom. Still say what a new always-on service or model would cost in RAM.
- **Shared Pi:** other projects will run on the same Pi, so keep this project's footprint small and never rely on a fixed host port. Publish ports through `.env` variables with defaults, keep unique container/volume names, and never bind a database to all interfaces.
- **ARM64:** new Docker images and npm packages with native code must have linux/arm64 builds. Check (`docker manifest inspect`) before adding.
- **No laptop assumptions:** no hard-coded `localhost` URLs, Windows paths, or ports published to the whole network. Config goes through `.env`. The Vaultwarden address is `VW_DOMAIN` in `.env`.
- **Keep it in sync:** any change to services, env vars, ports, volumes, or data locations must also be reflected in `docs/raspberry-pi.md` (the migration checklist) in the same task.
- **State outside git** (Postgres data, `storage/` files, the Vaultwarden vault, `.env`) does not move with `git clone`; the checklist tracks how each one migrates.
- Don't build Pi deployment config early unless asked. The checklist records it as pending.

## 1. Think Before Coding

Don't assume. Don't hide confusion. Surface tradeoffs.

- Inspect the owning file, API route, schema model, or failing behavior before editing.
- State assumptions and the cheapest check that could disprove them.
- If a request has materially different interpretations, ask. Don't silently pick a large architectural direction.
- Prefer existing patterns over a new framework, service, storage layer, or abstraction.

## 2. Simplicity First

Minimum code that solves the problem. Nothing speculative.

- No unrequested features, abstractions, dependencies, or config.
- Reuse existing Tailwind, Framer Motion, lucide-react, Prisma, and NextAuth patterns.
- Keep the Pi deployment practical: local/self-hosted services only, no paid or cloud-only dependencies.
- If 200 lines could be 50, rewrite it.

## 3. Surgical Changes

Touch only what you must. Clean up only your own mess.

- Don't modify unrelated files, APIs, schemas, permissions, or auth behavior.
- The worktree often has uncommitted work. Preserve it; never revert or reformat what you didn't change.
- Match surrounding style. No drive-by formatting or refactors.
- Remove only imports/code made unused by your change. Mention unrelated dead code rather than deleting it.

## 4. Goal-Driven Execution

Define success criteria. Loop until verified.

- State a concrete success condition before editing, then run the narrowest check right after the first substantive edit.
- TypeScript/React: check diagnostics, then `npm run build` from `app/` when practical.
- Prisma: `npx prisma validate` and `npx prisma generate`. Create migrations only when the task requires a schema change.
- Docker: `docker compose config`, then verify the affected service or route after restart.
- Report failures honestly, including pre-existing failures and environment limits. Never claim a check passed that you didn't run.

## Sprint Workflow

Adapted from gstack: Think → Plan → Build → Review → Test → Ship. Scale the ceremony to the task; a typo fix skips straight to Build.

- **Search before building.** Look for an existing module, component, route, or Prisma model that already does most of it. Extend it rather than adding a parallel one.
- **Plan non-trivial work first** (new module, schema change, auth/permission change, anything touching more than ~3 files). Write down the scope, data flow, edge cases, and how you'll verify it. Use `/plan-review`.
- **Pick a scope mode** for planning and stay in it: *Expand* (build the bigger version), *Hold* (exactly the request), *Reduce* (cut to the minimum useful slice). Default is Hold.
- **Gate each phase.** Don't move on until the previous phase's exit check passes: plan approved → it builds → validation passes → audit clean (for modules/API routes) → then ship.
- **Record decisions.** For lasting architectural choices (new service, schema shape, auth model, storage location), add a short ADR in `docs/adr/` using `docs/adr/0000-template.md`. Check existing ADRs before proposing something that contradicts one.
- **Debug by hypothesis.** Reproduce, form a hypothesis, test it, then fix the root cause. Use `/investigate`.
- **Review before shipping.** Use `/module-audit` on any new or changed module or API route, and the built-in `/code-review` for general bugs.
- **CI:** `.github/workflows/ci.yml` runs on every push to `main` or `feat/sarvam-maya-core` and on pull requests (a fresh-database migrate and seed, a production build, and a smoke test of every page and API). When you add or rename a route, change seeded users or permissions, or change a script, update its smoke test in the same task.
- **Ship deliberately.** Use `/ship`. Never commit, push, or open a PR unless asked.
- **Be careful with destructive actions.** Confirm before `rm -rf`, `DROP`/`TRUNCATE`, `prisma migrate reset`, `docker compose down -v`, `git reset --hard`, or force-push. When debugging one module, don't edit files outside it.

## Project Rules

**Security (non-negotiable)**
- API routes must call `getServerSession(authOptions)` and check `isAdmin(role)` (from `app/src/lib/auth.ts`) before any DB access.
- Scope user-owned records to the data owner: `dataOwnerOf(session user id)` from `lib/auth.ts` (Admin_Backup shares Administrator's data). Access checks (`isAdmin`) and per-account things (profile, password, preferences, reveal password checks) use the signed-in account's own ID.
- Vault data lives only in Vaultwarden. Never add it to Prisma models. The dashboard reaches it only through `bw serve` on loopback (`lib/vault/bw.ts`), and every secret route goes through `secretGate` in `lib/vault/guard.ts` (see VAULT.md).
- Never commit `.env`, SSH keys (`exit`, `exit.pub`), `node_modules`, `.next`, or `storage/` data.

**Structure**
- Pages: `app/src/app/(dashboard)/<module>/`. APIs: `app/src/app/api/<module>/`. Keep the routing structure and sidebar permission behavior.
- Use the Prisma singleton at `app/src/lib/prisma.ts`.
- Write actions: validate input explicitly, enforce write permission, scope ownership, and record an activity log where the module already does.

**UI**
- Use theme tokens (`bg-accent`, `bg-surface`, `bg-surface-muted`, `rounded-card`, pastel tints) and shared variants from `app/src/lib/motion.ts`.
- Keep SSR output deterministic: no locale- or time-dependent rendering in client components unless a stable locale/time zone is set or it renders after mount.

## UI Design Direction

Adapted from taste-skill and impeccable. These dials are defaults for new or changed UI; change them here when you want a different feel.

- `DESIGN_VARIANCE: 3/10` Consistent, predictable layouts that match the existing modules. No experimental asymmetry.
- `MOTION_INTENSITY: 3/10` Subtle hover and enter/exit transitions using `app/src/lib/motion.ts`. No scroll-driven or magnetic effects.
- `VISUAL_DENSITY: 6/10` Dashboard-level density: show the useful information without crowding.

Rules for any UI you write or change:
- Don't use gray text on colored backgrounds; use a darker or lighter shade of the background color.
- Don't use pure black or pure gray. Tint neutrals toward the theme.
- Don't wrap everything in cards or nest cards inside cards.
- Don't use bounce or elastic easing.
- Reuse the existing tokens and components (`components/ui/`, theme variables) before inventing new styles.
- Colours: UI chrome uses the palette tokens only (`accent`, `on-accent`, `surface`, `fg`, `muted`, `line`, `sb-*`; see `DESIGN.md` §2), so all 30 palettes and dark mode work. Put `text-on-accent` (not `text-white`) on `bg-accent`. No purple/indigo literals: `npm run check:colors` and `npm run check:palettes` run in CI.
- Icons: render through `<AppIcon name="..." />` (`components/icons/`), never a library component directly, so the Settings > Appearance > Icons choice applies. Add a new concept to `ICON_NAMES` and `DEFAULT_ICONS` in `iconRegistry.ts`; 3D and Rive versions are optional and fall back. Sources and licenses: `docs/icon-sources.md`.
- `backdrop-filter` blur runs on the viewing device (a phone, or the Pi only if it drives a kiosk display), not on the Pi server. Fine for a few surfaces; don't stack many blurred layers on one screen.
- Don't add a font, animation library, or UI dependency for looks alone. Changing the global font is the user's call, not a drive-by edit.

Visual style: **macOS Sequoia Glassmorphism (Vibrancy) + Flat Design 2.0 (semi-flat) + Soft Rounded UI, with a vertical outline-icon rail (orange active state), and liquid glass only for floating layers (popovers, toasts, modals)**. Cards (`bg-surface`) sit a shade lighter than the page, like macOS System Settings, with a faint top-left sheen (`.sheen`), a hairline edge (`--neu-edge`) and a short soft drop shadow; no neumorphic double shadows. Inputs are flat wells with a hairline. Primary actions (`bg-accent` buttons) get a top-lit gradient and an accent-tinted drop shadow. Shadow tokens keep their old names: `--neu-sm/md/lg` for raised cards, buttons and chips, `--neu-inset` for inputs and tracks, `--neu-pressed` for pressed states (`globals.css`). Tailwind's `shadow-sm/md/lg/xl/inner` are mapped to these, so use them rather than arbitrary shadows. No glass blur, gradients or texture on in-page chrome. **Liquid glass** (`.liquid-glass`, or `.liquid-glass-sb` tinted with the sidebar colour) is only for layers that float over other content: the dashboard overlays on the artwork, the command palette, modal dialogs, popovers, toasts (`rounded-full liquid-glass`), map overlays, sidebar flyouts and the phone menu button. Never stack several glass layers on one screen. The sidebar (`components/Sidebar.tsx`, `.sb-glass`) is a vibrancy rail (`--sb-bg` with backdrop blur, 276px, collapsing to a 72px outline-icon rail) whose active item is an orange (`#ff9500`) pill (`.sb-pill`) that slides between items; orange is only for the rail (shared `layoutId` spring) and smooth width/expand morphs. Its colors come from the user's colour palette (`--sb-*`, set by `src/theme/applyPalette.ts`); add or change palettes in `src/theme/palettes.ts`, never in the sidebar. Apply the same style to other surfaces only when asked, so the app doesn't get restyled piecemeal. This style overrides the "no bounce" rule only for the sidebar pill, and its spring is nearly critically damped.

Use `/design-review` to audit a page or component against these rules. The `ui-ux-pro-max` skill (`.claude/skills/ui-ux-pro-max`, offline) has the UX rule base and pre-delivery checklist: run `python .claude/skills/ui-ux-pro-max/scripts/search.py "<query>" --domain ux` for a specific concern. Ignore its colour suggestions where they break the no-purple rule or the palettes. After UI changes run `cd app && npm run audit:ui` (whole-app accessibility + performance check in headless Chrome; also the git pre-push hook, installed with `npm run hooks:install`). `/impeccable <command>` (audit, critique, polish, layout, ...) is installed too; when its "go bold" guidance conflicts with the dials or visual style above, the dials win. Its hooks are deliberately not enabled (they download and run a native binary), and `/impeccable init` and `document` would write `PRODUCT.md`/`DESIGN.md`, so don't run them without asking (a `DESIGN.md` already exists).

## External Services

Before adding an outside API or hosted service, read `docs/free-resources.md`. Prefer what's already self-hosted here (ntfy, Caddy, Vaultwarden). Any external API must be free, need no key where possible, and be called from the server, never with Vault data or another person's private data in the request. Don't add a paid or key-gated service without asking.

**Maps (Trips):** Leaflet only, no react-leaflet or other map library. Geocode with Nominatim from the server only, once when a trip is saved (lat/lng are stored; repeat only if the destination text changes), identified by `NOMINATIM_USER_AGENT`, about 1 request a second, never in a loop. Map tiles come from OpenStreetMap with attribution. Map links are plain URLs with the destination URL-encoded; no API keys and no paid map services.

## Working Style

- Always use Context7 (`resolve-library-id`, then `query-docs`) for library/API docs, setup, and config steps (Next.js 15, Prisma 5, NextAuth v4, Tailwind, Framer Motion, Docker images) without being asked. Don't use it for project business logic.

- Use the `chrome-devtools` MCP (`.mcp.json`) to verify UI changes in a real browser against the dev app. It can read anything in the browser it drives, so never point it at the Vault (`:8443`) or a signed-in real account; log in with the seeded dev users only.
- Keep diffs reviewable. Comments only where the code is otherwise hard to follow.
- Finish implementation, focused validation, and runtime verification in the same task when feasible.

## graphify

This project has a knowledge graph at graphify-out/ with god nodes, community structure, and cross-file relationships.

Rules:
- For codebase questions, first run `graphify query "<question>"` when graphify-out/graph.json exists. Use `graphify path "<A>" "<B>"` for relationships and `graphify explain "<concept>"` for focused concepts. These return a scoped subgraph, usually much smaller than GRAPH_REPORT.md or raw grep output.
- If graphify-out/wiki/index.md exists, use it for broad navigation instead of raw source browsing.
- Read graphify-out/GRAPH_REPORT.md only for broad architecture review or when query/path/explain do not surface enough context.
- After modifying code, run `graphify update .` to keep the graph current (AST-only, no API cost).
