# DESIGN.md — Personal Dashboard

Design system for AI agents building UI in `app/`. Source of truth for tokens: `app/src/app/globals.css` and `app/tailwind.config.ts`. Use tokens, never hard-coded hex values.

## 1. Visual Theme & Atmosphere
Soft, calm "liquid glass" on a lilac canvas. Translucent white cards float over a pale lilac page with two faint radial glows (violet top-left, teal bottom-right). A saturated violet glass sidebar anchors the left. Pastel tint cards add color-coded categories. Friendly and airy, not dense or corporate.

## 2. Color Palette & Roles
| Token | Light | Role |
|---|---|---|
| `--accent-color` (`accent`) | `#5b4fe9` | Primary actions, links, focus ring |
| `--text-color` | `#202238` | Body text |
| `--surface-muted` | `#eeeafb` | Page background base, muted panels |
| `--surface-color` | `rgba(255,255,255,.68)` | Glass card fill |
| `--tint-yellow/mint/pink/lilac/peach` | `#fff8d9 #ddf7ed #ffe5ee #eee7ff #ffeadb` | Category-coded card backgrounds |
| `--sidebar-accent` | `#a9c7ff` | Sidebar highlights |
| `--sb-text / --sb-muted / --sb-dim` | `#f7f5ff / #e6e2ff / 58% white-lilac` | Sidebar text levels |
| `gray-400 / gray-500` | `#646880 / #565b73` | Muted text, tuned for 4.5:1 contrast on page and tint cards |

Runtime behavior: `--accent-color` is overridden per user from Settings > Appearance (a color picker), so never assume `#5b4fe9`; always use the `accent` token. The theme is set via `document.documentElement.dataset.theme`; the "system" option currently resolves to light (only "dark" switches to dark). There are no `dark:` Tailwind classes, so dark support must come from CSS variables or `[data-theme="dark"]` rules.

Dark mode (`[data-theme="dark"]`): page `#15152a`, surface `#111827`, muted `#1f2937`, text `#f3f4f6`, tints become deep desaturated versions of the same hues.

## 3. Typography
Font stack: `"Avenir Next", "Segoe UI", sans-serif` (no web font is loaded, so it renders as Avenir Next on Apple devices and Segoe UI on Windows). Headings are bold; helper and footer text is small (about 11-12px) in muted gray. Hierarchy comes from size and weight, not extra families. Small/muted text must use `gray-400`/`gray-500` (already contrast-checked), never lighter grays.

## 4. Component Styling
- **Cards:** `bg-surface` (glass gradient, 1px glass border, `--glass-shadow`, 22px blur), radius `rounded-card` (24px).
- **Radii in practice:** `rounded-card` (24px) for cards (dominant); `rounded-full` for pills, badges and round buttons; `rounded-2xl` / `rounded-xl` for inner panels, inputs and controls; `rounded-3xl` and `rounded-[32px]` for the sidebar and its flyouts. `rounded-chip` (16px) is defined but barely used.
- **Tint cards:** one of the five `tint-*` backgrounds; keep one hue per category consistently.
- **Sidebar:** `.sb-glass` (violet gradient, specular inset highlights, 28px blur). Focus outline is white.
- **Buttons/links:** accent-filled primary; muted `surface-muted` secondary. All interactive elements transition 160ms.
- **Focus:** `3px` ring of accent at 28% opacity, 2px offset. Never remove it.

## 5. Layout Principles
Generous padding, large radii, card-based grid. Group related content in a single card; separate groups with consistent gaps rather than dividers.

## 6. Depth & Elevation
Two levels only: page (gradient canvas) and glass surface (`--glass-shadow: 0 18px 50px rgba(72,69,135,.12)`). Sidebar is the highest elevation (`0 24px 60px rgba(52,38,142,.38)`). Do not add extra shadow tiers.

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
