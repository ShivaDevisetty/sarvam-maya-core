# DESIGN.md — Sarvam Maya Core

Design system for AI agents building UI in `apps/web/`. Source of truth for tokens: `apps/web/src/theme/palettes.ts` (the colour scheme), `apps/web/src/app/globals.css` and `apps/web/tailwind.config.ts`. Use tokens, never hard-coded hex values.

## 1. Visual Theme & Atmosphere
**Cashew's style** ([Cashew](https://github.com/jameskokoska/Cashew), ADR 0008): Material 3 colours generated from one accent colour, Montserrat text with Metropolis headings (§2), Material rounded icons, and Cashew's shapes.
- **Page:** plain white (or black in dark mode). With Material You on, the background is a pastel of the accent.
- **Cards:** the card colour with a soft all-round shadow.
- **Buttons:** rounded pills in the accent's light tint (secondaryContainer).
- **Sidebar:** a plain panel with a 3px edge; the selected item is a rounded pill. Phones get Cashew's bottom navigation bar.
- **Titles and text:** big bold titles; text is pure black or white.

Every module follows it, Files and Net Worth's Personal Digital Wallets included (the earlier `.legacy-theme` is gone). Budget is native (ADR 0019) and rebuilt in Cashew's layouts (`components/budget/`): an account strip, budget cards with a band tinted in the category colour (`.cat-band`, `.cat-fill` beside `.cat-tile` in globals.css), a Today mark and a per-day allowance, round category pictures in the activity list, and a + that opens a quick-add drawer.

## 2. Color Palette & Roles
`schemeVars(accent, style, mode)` in `palettes.ts` builds the variables. Each one is a Material 3 role from `@material/material-color-utilities` (a tonal-spot scheme seeded by the accent; `MaterialDynamicColors`). "Standard" keeps the neutral roles grey; "Material You" takes them from the accent; "full black" makes the dark page black. No code is ported from Cashew (ADR 0007, ADR 0008). The Flutter app uses the same mapping (`apps/mobile/lib/theme/palettes.dart`, `tokens.dart`).

| Variable (Tailwind) | Material 3 role |
|---|---|
| `--bg` | `surface`: the page (grey with "standard", tinted with Material You, black with full black in dark mode) |
| `--text` (`fg`), `--text-muted` (`muted`) | `onSurface` and `onSurfaceVariant` (passes WCAG AA on every surface). `gray-*` is mixed from these |
| `--accent` (`accent`), `--on-accent` (`on-accent`) | Material primary: toggles, links, focus, selected marks. Accent text (`text-accent`) is the same primary |
| `--container` (`container`), `--on-container` (`on-container`) | secondaryContainer: the sidebar pill, selected chips, the Theme select |
| `--btn-bg`, `--btn-fg` | The tonal button: `secondaryContainer` (standard) or `primaryContainer` (Material You). `bg-accent` buttons and links get it automatically |
| `--secondary` (`secondary`), `--accent-2` (`accent2`) | Material secondary (unselected sidebar icons), tertiary (charts, badges) |
| `--surface` (`surface`), `--surface-2` (`surface-muted`), `--surface-3` (`surface-strong`) | Cards (`surfaceContainerLowest` light, `surfaceContainer` dark); inputs, chips and inner panels (`surfaceContainerLow`); progress tracks and disabled controls (`surfaceContainerHighest`) |
| `--border` (`line` / `border`) | `surfaceContainerHigh`: hairlines |
| `--sb-*` (`sb`, `sb-muted`, `sb-dim`, `sb-active`, `sb-active-fg`, `sb-line`, `sb-hover`, `sb-input`) | Sidebar only; derived from the above, plus `--sb-border` for its edge |
| `--nav-bg`, `--nav-indicator` | Phone navigation bar (`surfaceContainer`) and its selected pill (`secondaryContainer`) |
| `--income`, `--expense` (`income`, `expense`) | Income green and spending red, HCT hues 145 and 25, AA on every surface |
| `--danger`, `--success`, `--warning` | Status colours; never themed |
| `--tint-yellow/mint/pink/lilac/peach` | Category card backgrounds, mixed toward the card colour |

**Settings > Appearance:**
- **Accent colour:** the default #1B447A, nine picker colours (HCT hues from green round to yellow, chroma 52, tone 62), or a custom colour. Grey accents go through the same scheme.
- **Material You.**
- **Full black dark mode:** with Material You on.
- **Theme:** Light, Dark or System.

They are saved per account: `User.accentColor` (null = default), `User.palette` (colour style: `standard`, `material-you`, `material-you-black`) and `User.theme`. An inline script paints them before first paint. `<html>` carries `data-palette` (the style), `data-mode` and `data-theme`. Tailwind `dark:` variants key off `[data-mode="dark"]`.

**Rules:**
- Every accent, style and mode passes WCAG AA (`npm run check:palettes`).
- CI fails on a purple/indigo literal outside `src/theme/` (`npm run check:colors`). Cashew's purple accents and category colours live in `src/theme/`.
- Category colours (expense categories, workout types, file kinds) are fixed, distinct hues, not scheme colours.

## 3. Typography
**Montserrat** (SIL Open Font Licence) for text, as `--font-app` (weights 400–800), and **Metropolis**, the old mobile UI's font, for every heading (`h1`–`h3`, `--font-heading`, weights 600–800, `app/fonts/`). The Sarvix brand is locked: the SARVIX CORE wordmark is Bruno Ace SC (`.brand-wordmark`, one weight made bold by a thin outline in the text's colour) and the tagline Rajdhani 600 (`.brand-tagline`), as in the original logo; nothing in Settings changes them. All four are served from the app (`next/font`, `app/layout.tsx`), never from Google at run time. Budget (Cashew's own build) and the Flutter app use Metropolis throughout. My Journey (`/profile/journey`) styles its title and subtitles with `.brand-wordmark` and `.brand-tagline`, and its hero takes one of three atmospheres built only from scheme tokens: Dawn `bg-tint-peach`, Day `bg-tint-yellow`, Twilight `bg-on-container text-container` (`container` / `on-container` swapped in dark mode, so night stays dark). The Living Realm map is an illustration, so like the category colours its landscape (hills, river, buildings, gold, lanterns) uses fixed hues from `theme/realmPalette.ts`, one palette per atmosphere, with gradients only inside that picture; its pills, sheets and buttons stay on scheme tokens. Nowhere else uses any of this. The startup screen (`components/brand/AppSplash.tsx`) plays "Head forms" inside the app (not on the sign-in pages), once per browser tab and again right after signing in, on the palette's own background:
- The stag builds from three layers cut from the logo (`public/brand/stag-body|face|antlers.webp`): the shield settles, the face grows in, the antlers grow out of it.
- SARVIX CORE rises, a light sweeps across the stag, and Fluent-style dots in the stag's orange orbit underneath.
- It lasts 5.3 s (at most 8 s). Under reduced motion it holds still.
- The startup sound, "Ambient rise" (`startupSound.ts`, made with Web Audio), plays with it where browsers allow sound without a click: the installed app on a computer or Android. Elsewhere it is silent.
- **Titles:** large and bold. Page titles come from `PageHeader`: 32px (38px from `sm`), centred, with a 64px tinted bar (`bg-container`, 24px title) pinned at the top once the title scrolls away.
- **Body text:** 15–16px.
- **Helper text:** 13–14px in `muted`.

Hierarchy comes from size and weight. Monospace is kept only for keyboard keys, text-file previews and the numbers printed on card pictures.

## 4. Component Styling
- **Cards:** `bg-surface rounded-card` (20px), with Cashew's soft all-round shadow from `--shadow`. There are no borders and no sheen.
- **Radii in practice:**
  - `rounded-card` (20px) for cards;
  - `rounded-full` for pills, sidebar items, chips and round buttons;
  - `rounded-[15px]` for text fields (Cashew's TextInput);
  - `rounded-[20px]` for big buttons.
- **Buttons:**
  - `bg-accent` buttons and links render as Cashew's Button (secondaryContainer pill, `--btn-bg`/`--btn-fg`) and shrink to 95% when pressed.
  - Secondary actions use `bg-surface-muted`.
  - All interactive elements transition in 160–200 ms.
- **Inputs:** filled `bg-surface-muted`, no border, rounded; focus shows the accent ring.
- **Cashew's building blocks** (`components/ui/`):
  - `PageHeader`: every page's title (see Typography).
  - `FilterPills`: selection chips, the chosen one `bg-container`, the rest `bg-surface-muted`.
  - `Segmented`: a short choice (currency, view, filter) as Cashew's tab selector, a `bg-surface-muted` track with the chosen option in `bg-container`. Don't hand-write toggle groups.
  - `Amount`: money in is `text-income` with ▲, money out `text-expense` with ▼; the arrow replaces the sign. `--income`/`--expense` are deepened in light mode for contrast.
  - `LookBadge`: something's Cashew picture or emoji on its colour tile (To-Do lists, note tags, trips, file folders, ID types, loans, investments, cash). Tap it to change the look; saved per data owner in `ItemLook` (`/api/looks`, `lib/looks.ts`). It is a button, so place it beside a row's button or link, never inside.
  - Display settings (Settings › Preferences › Formatting and › Appearance › Accessibility & motion, `DisplayProvider`): `[data-contrast="more"]` darkens muted and grey text, `[data-motion="off"]` stops CSS motion (Minimal stops framer-motion movement), and compact headers make `PageHeader` the tinted bar from the start. `CountUp` honours Number animation.
  - `Fab`: the page's main add action, a 60px (70px from `md`) rounded square in `secondary` at the bottom right. Put it last on the page; one per page.
- **Switches:** Material 3 (`MacToggle`): an accent track with an on-accent thumb when on; outlined when off.
- **Laptop layout (md and up):** a grey frame (`bg-surface-strong/50`) holding the sidebar, the top bar (`components/TopBar.tsx`: search, quick add, bell, account) and each page's rounded panel (`bg-[var(--bg)]`). Cards there carry a hairline border instead of a shadow (`--shadow-card`, globals.css). Page headers are left-aligned with a breadcrumb of the page's section (`sectionOf`, `sidebar/nav-config.ts`).
- **Sidebar:** `.sb-glass` panel, 268px on laptops.
  - Laptop rows are 34px: 18px icons, 14px labels, uppercase section headings, the To-Do due count; Vault, Settings and a red Sign out at the bottom, then the account's Google Drive card in the accent. It doesn't fold.
  - The phone's More drawer keeps 24px icons with 16px labels, the module search and the profile with the buddy.
  - The selected item is a `bg-sb-active` pill (rounded-xl on laptops, round in the drawer) that glides (tween, no spring).
- **Phone navigation bar:**
  - Four destinations: Home, Money, Calendar, To-Do, then More.
  - The selected one has a 64×32 `--nav-indicator` pill behind its icon and a bold 13px label.
  - More opens the full list as a drawer.
- **Floating layers** (dialogs, popovers, command palette, toasts): `.liquid-glass`, which is now solid like Cashew's popups (page background, deep soft shadow). Never stack them.
- **Icons:**
  - `<AppIcon name="..." />`. The default style (since 2026-11-17) is **Two-colour**: Lucide's line icons with the outline in the icon's text colour and the details in the accent (`components/icons/duoIcons.ts`, from `scripts/make-duo-icons.mjs`; `.duo` in globals.css). The details draw in once (0.28 s) on hover (mouse), on press (touch) and when an item becomes current or selected; with reduced motion they're simply there. On an accent fill or a status colour (delete, income, warning) the whole icon takes that one colour. The Flutter app's navigation uses the same drawings (`DuoIcon`).
  - Rounded (Material Icons Round, Cashew's set), Lucide ("Line"), 3D and Rive are optional styles in Settings.
  - Country flags are circles (Travel); brand, merchant and account logos are circles too.
- **Focus:** a 3px ring of `--focus-ring` (accent at 55%) with a 2px offset. Never remove it.
- **Motion** (web `lib/motion.ts` at 3/10; Flutter `Motion` in `lib/theme/tokens.dart` at 6/10, ADR 0006):
  - Motion shows meaning (grouping, order, cause, change), never decoration.
  - One focal animation at a time; the rest holds still.
  - Change a thing in place rather than swapping it out (the wallet cards fan out of the same pocket).
  - Nothing moves while text is being read.
  - Ease out and settle, with no bounce.
  - With reduced motion on, the same things appear in the same order without moving.

## 5. Layout Principles
Generous padding, large radii, card-based grid. Group related content in a single card; separate groups with consistent gaps rather than dividers.

## 6. Depth & Elevation
Cashew uses two shadows, both coloured `--shadow-color` (grey at 12%; transparent with Material You in dark mode):
- **`boxShadowGeneral`** for cards: `--shadow`, `0 0 20px 8px`. Tailwind `shadow-md`, `shadow-lg` and `shadow-xl` map to it.
- **`boxShadowSharp`** for small controls and the phone bar: `--neu-sm`, `0 0 2px 2px`, Tailwind `shadow-sm`.

`shadow-inner` and `shadow-pressed` are none. Floating layers add a deeper drop shadow. Don't add other shadow tiers.

## 7. Do's and Don'ts
- Do use CSS variables and Tailwind token classes (`bg-accent`, `bg-container`, `text-muted`, `text-income`).
- Do support both themes and Material You for every new component; test dark mode.
- Do keep text at WCAG AA contrast (4.5:1).
- Don't introduce new brand colours, gradients or font families.
- Don't use borders, glass blur or gradients on in-page chrome; depth comes only from Cashew's shadows.
- Start every page with `PageHeader`, outside the page's padding; don't hand-write `<h1>` titles.

## 8. Responsive Behavior
Tailwind breakpoints; the main breakpoint is `md`.
- **At `md` and up:** the sidebar is sticky on the left, full height, with modules under small section headings.
- **Below `md`:** Cashew's bottom navigation bar replaces it. `<main>` is padded by 80px plus the safe area, and toasts sit above the bar.

Cards stack single-column on small screens. Touch targets are at least 44px.

## 9. Agent Prompt Guide
"Build this as a Cashew card (`bg-surface rounded-card`), use a `bg-accent` button for the primary action (it renders as Cashew's pill) and a `tint-*` background for category emphasis. Follow DESIGN.md; verify light, dark and Material You."
