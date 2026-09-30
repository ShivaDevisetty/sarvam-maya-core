# DESIGN.md — Personal Dashboard

Design system for AI agents building UI in `app/`. Source of truth for tokens: `app/src/app/globals.css` and `app/tailwind.config.ts`. Use tokens, never hard-coded hex values.

## 1. Visual Theme & Atmosphere
Soft, calm "liquid glass" in a **two-tone colour palette** the user picks in Settings > Appearance (19 palettes, each with a light and a dark variant; default Cyprus × Sand). Colour 1 paints the sidebar, colour 2 the main area: a flat page background with one faint accent glow, translucent cards, and accent-coloured actions. Pastel tint cards add colour-coded categories. Friendly and airy, not dense or corporate. No purple anywhere in the UI (the Dashboard's mood artwork keeps its own colours).

## 2. Color Palette & Roles
Palettes live in `app/src/theme/palettes.ts`; `applyPalette()` sets nine base variables on `<html>` and everything else is derived in `globals.css` with `color-mix()`. Use the Tailwind names, never hex.

| Variable (Tailwind) | Role |
|---|---|
| `--bg` | Page background of the main area (`body`, with `--main-glow`) |
| `--text` (`fg`), `--text-muted` (`muted`) | Body text; muted text. `gray-*` is derived from these (gray-500 = 62% text), so it follows every palette and mode |
| `--accent` (`accent`), `--on-accent` (`on-accent`) | Buttons, active items, toggles, focus; text/icons on accent. Accent-coloured *text* (`text-accent`) uses `--accent-text` |
| `--accent-2` (`accent2`) | Charts, badges, secondary highlights |
| `--accent-soft`, `--accent-hover` | Hover/selected tints; darker hover of accent |
| `--surface` (`surface`), `--surface-2` (`surface-muted`), `--glass` (`glass`) | Cards; inputs, inner nav, chips; translucent light panels (`bg-glass/60`) |
| `--border` (`line` / `border`), `--shadow` | Hairlines; the one card shadow |
| `--sb-bg`, `--sb-text`, `--sb-active-bg`, `--sb-active-text` (+ derived `--sb-muted`, `--sb-dim`, `--sb-divider`, `--sb-hover`, `--sb-input-bg`) | Sidebar only (`sb`, `sb-muted`, `sb-active`, `sb-active-fg`, `sb-line`, `sb-hover`, `sb-input`) |
| `--danger`, `--success`, `--warning` | Status colours; never themed |
| `--tint-yellow/mint/pink/lilac/peach` | Category card backgrounds, mixed toward the palette surface |

Runtime: the palette and Light/Dark/System theme are saved per account (`User.palette`, `User.theme`). An inline script paints them before first paint (server value when signed in, localStorage otherwise), and System follows the OS switch live. `<html>` carries `data-palette`, `data-mode` and `data-theme` (same value as data-mode); Tailwind `dark:` variants key off `[data-mode="dark"]`.

Rules: every palette passes WCAG AA (`npm run check:palettes`), and CI fails on any purple/indigo literal (`npm run check:colors`). Category colours (expense categories, workout types, file kinds) are fixed, distinct, non-purple hues, not palette colours.

## 3. Typography
Font stack: `"Avenir Next", "Segoe UI", sans-serif` (no web font is loaded, so it renders as Avenir Next on Apple devices and Segoe UI on Windows). Headings are bold; helper and footer text is small (about 11-12px) in muted gray. Hierarchy comes from size and weight, not extra families. Small/muted text must use `gray-400`/`gray-500` (already contrast-checked), never lighter grays.

## 4. Component Styling
- **Cards:** `bg-surface` (glass gradient, 1px glass border, `--glass-shadow`, 22px blur), radius `rounded-card` (24px).
- **Radii in practice:** `rounded-card` (24px) for cards (dominant); `rounded-full` for pills, badges and round buttons; `rounded-2xl` / `rounded-xl` for inner panels, inputs and controls; `rounded-3xl` and `rounded-[32px]` for the sidebar and its flyouts. `rounded-chip` (16px) is defined but barely used.
- **Tint cards:** one of the five `tint-*` backgrounds; keep one hue per category consistently.
- **Sidebar:** `.sb-glass` (vertical gradient of `--sb-bg`, soft specular edge). Only `--sb-*` tokens; the selected item is a solid `sb-active` pill with `sb-active-fg` text. Focus outline is `--sb-text`.
- **Buttons/links:** accent-filled primary; muted `surface-muted` secondary. All interactive elements transition 160ms.
- **Focus:** `3px` ring of `--focus-ring` (accent at 55%), 2px offset. Never remove it.

## 5. Layout Principles
Generous padding, large radii, card-based grid. Group related content in a single card; separate groups with consistent gaps rather than dividers.

## 6. Depth & Elevation
Two levels only: page and surface (`--shadow`, tinted by the palette text colour; `shadow-[var(--shadow)]`). The sidebar is the highest elevation (a shadow of its own darker gradient end). Do not add extra shadow tiers.

## 7. Do's and Don'ts
- A few hard-coded hexes exist in components (`#2a1f7a`, `#17152e`, `#1b1442`, `#ffd5dc`); don't add more, and prefer tokens when touching them.
- Do use CSS variables and Tailwind token classes (`bg-accent`, `bg-tint-mint`, `text-gray-500`).
- Do support both themes for every new component; test dark mode.
- Do keep text at WCAG AA contrast (4.5:1) on tint cards.
- Don't introduce new brand colors, gradients, or font families.
- Don't use hard borders or heavy shadows; keep the glass look.
- Don't use pure black/white text on glass.

## 8. Responsive Behavior
Tailwind breakpoints; the main breakpoint is `md`. At `md` and up the glass sidebar is sticky on the left, with hover flyouts for nested items. Below `md` it is hidden and replaced by a 44px floating round button (bottom-right, `sb-glass`) that opens a drawer. Cards stack single-column on small screens and keep the 24px radius; touch targets are at least 44px.

## 9. Module Design Craft (via VoltAgent/awesome-design-md)
The repository integrates curated brand DESIGN.md files in `docs/design-systems/` to govern component aesthetics and micro-interactions across modules:
- **Main Dashboard (`/dashboard`)**: Linear + Raycast HUD — System telemetry gauges (Pi 5 CPU/Temp/RAM), command search, high-density glass cards with hairline borders.
- **Expenses & Spending (`/expenses`)**: Stripe Financial Suite — Mesh gradient cards, slide-over interactive digital receipt drawers, animated spend meters.
- **Banking & Accounts (`/banking`)**: Revolut & Stripe — Triple leather wallets, 3D flip card, quick-action chips (Transfer, Statements, Freeze), spending limit controls.
- **Tasks & Deadlines (`/tasks`, `/deadlines`)**: Linear Issue Tracker — Cycle progress bars, keyboard-first priority badges (Urgent, High, Medium, Low), triage dropdowns.
- **Health & Fitness (`/fitness`)**: Apple Health & Fitness — Concentric SVG activity rings (Move, Exercise, Stand), fluid hydration wave widget, SF-style metrics.
- **Trips & Travel (`/trips`)**: Airbnb + Apple Boarding Pass — Notched tear-off boarding pass ticket cards, day-by-day travel timeline, packing checklists.
- **Notes & Ideas (`/notes`)**: Notion — Distraction-free canvas, structured callouts, sticky note pinboards.
- **Files & Storage (`/files`)**: Apple Finder — Tactile 3D physical widgets (Folder, Photos, Videos, ZIP), floating view toolbars, animated storage meters.

## 10. Agent Prompt Guide
"Build this as a glass card (`bg-surface rounded-card`) on the lilac canvas, use `accent` for the primary action and a `tint-*` background for category emphasis. Follow DESIGN.md and the module's corresponding docs/design-systems/ guide; verify light and dark."
