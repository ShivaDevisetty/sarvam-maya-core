# DESIGN.md — Personal Dashboard

Design system for AI agents building UI in `apps/web/`. Source of truth for tokens: `apps/web/src/app/globals.css` and `apps/web/tailwind.config.ts`. Use tokens, never hard-coded hex values.

## 1. Visual Theme & Atmosphere
**macOS Sequoia Glassmorphism (Vibrancy) + Flat Design 2.0 (semi-flat) + Soft Rounded UI**, with a vertical outline-icon rail (orange active state) and **liquid glass** only for floating layers (popovers, toasts, modals), in a **two-tone colour palette** the user picks in Settings > Appearance (30 palettes, each with a light and a dark variant; default Cyprus × Sand). Colour 1 paints the sidebar, colour 2 the main area: a flat page with cards a shade lighter (like macOS System Settings), each with a hairline edge and a soft drop shadow; inputs are flat hairline wells; actions are accent-coloured pills. The sidebar is a vibrancy rail with an orange active item. Pastel tint cards add colour-coded categories. Friendly and airy, not dense or corporate. No purple anywhere in the UI (the Dashboard's mood artwork keeps its own colours).

## 2. Color Palette & Roles
Palettes live in `apps/web/src/theme/palettes.ts`; `applyPalette()` sets nine base variables on `<html>` and everything else is derived in `globals.css` with `color-mix()`. Use the Tailwind names, never hex.

| Variable (Tailwind) | Role |
|---|---|
| `--bg` | Page background of the main area (`body`, with `--main-glow`) |
| `--text` (`fg`), `--text-muted` (`muted`) | Body text; muted text. `gray-*` is derived from these (gray-500 = 62% text), so it follows every palette and mode |
| `--accent` (`accent`), `--on-accent` (`on-accent`) | Buttons, active items, toggles, focus; text/icons on accent. Accent-coloured *text* (`text-accent`) uses `--accent-text` |
| `--accent-2` (`accent2`) | Charts, badges, secondary highlights |
| `--accent-soft`, `--accent-hover` | Hover/selected tints; darker hover of accent |
| `--surface` (`surface`), `--surface-2` (`surface-muted`), `--glass` (`glass`) | Cards (same colour as the page); inner nav, chips and input wells (a shade darker); legacy `bg-glass/NN` panels (now flat) |
| `--border` (`line` / `border`), `--shadow` | Hairlines; the one card shadow |
| `--sb-bg`, `--sb-text`, `--sb-active-bg`, `--sb-active-text` (+ derived `--sb-muted`, `--sb-dim`, `--sb-divider`, `--sb-hover`, `--sb-input-bg`) | Sidebar only (`sb`, `sb-muted`, `sb-active`, `sb-active-fg`, `sb-line`, `sb-hover`, `sb-input`) |
| `--danger`, `--success`, `--warning` | Status colours; never themed |
| `--tint-yellow/mint/pink/lilac/peach` | Category card backgrounds, mixed toward the palette surface |

Runtime: the palette, Light/Dark/System theme and optional accent colour are saved per account (`User.palette`, `User.theme`, `User.accentColor`). The accent colour (Settings > Appearance > Accent colour: a preset, a custom colour, or the palette default) replaces only `--accent` in the main area, in both modes; `--on-accent` is then picked automatically (white or near-black, whichever reads better), so never assume the palette accent. An inline script paints them before first paint (server value when signed in, localStorage otherwise), and System follows the OS switch live. `<html>` carries `data-palette`, `data-mode` and `data-theme` (same value as data-mode); Tailwind `dark:` variants key off `[data-mode="dark"]`.

Rules: every palette passes WCAG AA (`npm run check:palettes`), and CI fails on any purple/indigo literal (`npm run check:colors`). Category colours (expense categories, workout types, file kinds) are fixed, distinct, non-purple hues, not palette colours.

## 3. Typography
Font stack: `"Avenir Next", "Segoe UI", sans-serif` (no web font is loaded, so it renders as Avenir Next on Apple devices and Segoe UI on Windows). Headings are bold; helper and footer text is small (about 11-12px) in muted gray. Hierarchy comes from size and weight, not extra families. Small/muted text must use `gray-400`/`gray-500` (already contrast-checked), never lighter grays.

## 4. Component Styling
- **Cards:** `bg-surface` (flat page colour with a faint top-left sheen, raised by `--neu-md` via `--shadow`, which includes a 1px top highlight and a hairline edge), radius `rounded-card` (24px). Tinted cards and icon chips add `.sheen`. Primary `bg-accent` buttons get a top-lit gradient and an accent-tinted shadow. Inputs, selects and textareas get `--neu-inset` automatically; buttons on `bg-accent`/`bg-surface` get a soft raise and press in on `:active`.
- **Radii in practice:** `rounded-card` (24px) for cards (dominant); `rounded-full` for pills, badges and round buttons; `rounded-2xl` / `rounded-xl` for inner panels, inputs and controls; `rounded-3xl` and `rounded-[32px]` for the sidebar and its flyouts. `rounded-chip` (16px) is defined but barely used.
- **Tint cards:** one of the five `tint-*` backgrounds; keep one hue per category consistently.
- **Sidebar:** `.sb-glass` (flat `--sb-bg`, extruded from the page with `--neu-lg`). Only `--sb-*` tokens; the selected item is a soft raised `.sb-pill` with `sb-active-fg` text, and the filter box is pressed in. Focus outline is `--sb-text`.
- **Liquid glass (floating layers only):** `.liquid-glass` (translucent palette surface, 20px saturated blur, specular top edge) for the dashboard overlays, command palette and modal dialogs; `.liquid-glass-sb` (sidebar-tinted) for sidebar flyouts and the phone menu button. It falls back to a solid surface where `backdrop-filter` is unsupported. Never on in-page cards, never stacked.
- **Buttons/links:** accent-filled primary; muted `surface-muted` secondary. All interactive elements transition 160ms.
- **Focus:** `3px` ring of `--focus-ring` (accent at 55%), 2px offset. Never remove it.
- **Motion** (web `lib/motion.ts` at 3/10; Flutter `Motion` in `lib/theme/tokens.dart` at 6/10, ADR 0006): motion shows meaning (grouping, order, cause, change), never decoration. One focal animation at a time; the rest holds still. Change a thing in place rather than swapping it out (the wallet cards fan out of the same pocket). Nothing moves while text is being read. Ease out and settle, no bounce. With reduced motion on, the same things appear in the same order without moving.

## 5. Layout Principles
Generous padding, large radii, card-based grid. Group related content in a single card; separate groups with consistent gaps rather than dividers.

## 6. Depth & Elevation
macOS Sequoia flat elevation: every step is a hairline ring (`--neu-edge`; a palette may set its own card edge tint via `edge` in palettes.ts, used in light mode) plus a short soft drop shadow. The tokens keep their old `--neu-*` names: `--neu-sm` (chips, pills, small buttons; `shadow-sm`), `--neu-md` (cards; `--shadow`, `shadow-md`/`lg`), `--neu-lg` (sidebar, hover lift; `shadow-xl`), `--neu-inset` (inputs, tracks; `shadow-inner`) and `--neu-pressed` (pressed buttons; `shadow-pressed`). Dark mode uses deeper drop shadows and a faint white hairline. Floating layers use `.liquid-glass` instead. Do not add other shadow tiers.

## 7. Do's and Don'ts
- Do use CSS variables and Tailwind token classes (`bg-accent`, `bg-tint-mint`, `text-gray-500`).
- Do support both themes for every new component; test dark mode.
- Do keep text at WCAG AA contrast (4.5:1) on tint cards.
- Don't introduce new brand colors, gradients, or font families.
- Don't use hard borders, glass blur or gradients on in-page chrome (glass is for floating layers only); depth comes only from the soft `--neu-*` shadows (Tailwind `shadow-sm/md/lg/xl/inner`).
- Don't raise things that aren't interactive or grouped content; keep the page calm.

## 8. Responsive Behavior
Tailwind breakpoints; the main breakpoint is `md`. At `md` and up the sidebar is sticky on the left: one flat list of modules under small section headings; folded to icons, hovering one shows its name. Below `md` it is hidden and replaced by a 44px floating round button (bottom-right, `sb-glass`) that opens a drawer. Cards stack single-column on small screens and keep the 24px radius; touch targets are at least 44px.

## 9. Module Design Craft (via VoltAgent/awesome-design-md)
The repository integrates curated brand DESIGN.md files in `docs/design-systems/` to govern component aesthetics and micro-interactions across modules:
- **Main Dashboard (`/dashboard`)**: Linear + Raycast HUD — Command search, quick-action pills, high-density glass cards with hairline borders.
- **Expenses & Spending (`/expenses`)**: Stripe Financial Suite — Mesh gradient cards, slide-over interactive digital receipt drawers, animated spend meters.
- **Banking & Accounts (`/banking`)**: Revolut & Stripe — Triple leather wallets, 3D flip card, quick-action chips (Transfer, Statements, Freeze), spending limit controls.
- **To-Do (`/tasks`, deadlines included)**: Apple Reminders sidebar (smart tiles, My Lists) with Notion-style tables grouped by when; see docs/ai-reference.md.
- **Health & Fitness (`/fitness`)**: Apple Health & Fitness — Concentric SVG activity rings (Move, Exercise, Stand), fluid hydration wave widget, SF-style metrics.
- **Trips & Travel (`/trips`)**: Airbnb + Apple Boarding Pass — Notched tear-off boarding pass ticket cards, day-by-day travel timeline, packing checklists.
- **Notes & Ideas (`/notes`)**: Notion — Distraction-free canvas, structured callouts, sticky note pinboards.
- **Files & Storage (`/files`)**: Apple Finder — Tactile 3D physical widgets (Folder, Photos, Videos, ZIP), floating view toolbars, animated storage meters.

## 10. Agent Prompt Guide
"Build this as a soft raised card (`bg-surface rounded-card`, flat on the page), use `accent` for the primary action and a `tint-*` background for category emphasis. Follow DESIGN.md and the module's corresponding docs/design-systems/ guide; verify light and dark."
