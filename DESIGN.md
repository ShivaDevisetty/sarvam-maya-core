# DESIGN.md — Sarvam Maya Core

Design system for AI agents building UI in `apps/web/`. Source of truth for tokens: `apps/web/src/theme/palettes.ts` (the colour scheme), `apps/web/src/app/globals.css` and `apps/web/tailwind.config.ts`. Use tokens, never hard-coded hex values.

## 1. Visual Theme & Atmosphere
**Pearl Aurora**, the app's design system (ADR 0029, after Sarvix, ADR 0024), for every account and on the web and in the Flutter app: pearl surfaces, white cards with soft depth, the accent's solid pill as the main button, a still aurora wash behind the page, and Metropolis for all type. The layouts, rounded icons and page header come from ADR 0008. Colours come from `schemeVars` in `theme/palettes.ts` (Flutter: `palettes.dart`, `tokens.dart`, compared by `check:palettes`); type, shapes and depth from `theme/sarvix.css`, keyed off `data-palette="sarvix"` on `<html>` (the stored id, kept so saved preferences match).
- **Page:** pearl (#F7FAFC; Aurora Night #0E161B) with a faint mint, lavender and sky wash (`--sx-wash`, static gradients, no blur), inside a pearl frame on laptops, the page panel rounded 36px.
- **Cards:** white (#152129 in dark mode), 22px corners, a soft two-layer shadow (`--shadow-card`).
- **Hero:** `.sx-hero`, the teal gradient #0F6F86 → #127F7A with white text (AA on every stop).
- **Buttons:** the accent's solid pill (teal by default) with white text, lifting on hover; its soft tint (`--container`) marks selected things and the open page.
- **Frame:** Sarvix's pill top bar (this account's sidebar groups as tabs with a sliding solid pill; search, quick add, bell; the account menu) over a round rail of every page, the open one a solid circle, which starts level with the top of the page panel. At the top left the mark stands on the frame with nothing behind it: the Brand Kit V3.2 mark, SARVIX with an orange full stop and CORE under it in bold orange (`--brand-orange`, the logo's own orange whatever the accent; `theme/sarvix.css`); small laptops show the mark only. Phones get a floating pill navigation bar.
- **Titles and text:** page titles 44px at weight 500 on laptops (32px on phones); nothing above semibold.
- **Pop-ups:** the card colour with a hairline and a deep soft shadow.

Every module follows it, Files and Net Worth's Personal Digital Wallets included (the earlier `.legacy-theme` is gone). Budget is native (ADR 0019) and rebuilt in Sarvix's layouts (`components/budget/`): an account strip, budget cards with a band tinted in the category colour (`.cat-band`, `.cat-fill` beside `.cat-tile` in globals.css), a Today mark and a per-day allowance, round category pictures in the activity list, and a + that opens a quick-add drawer.

## 2. Color Palette & Roles
`schemeVars(accent, mode)` in `palettes.ts` builds the variables from `NEUTRALS` (Pearl light, Aurora Night dark) and one of five accents, each darkened from the concept until it passes WCAG AA: teal #067F7B (the concept's #078F8B is 3.95:1), blue #1F6FD1, violet #6655D1, rose #B8456D, amber #946000. Their bright partners (`--accent-2`: mint #69D8C8, sky #5C9CEB, lavender #9A8BF0, blush #F4A3A6, honey #FFC76B) are fills only, never text. Accent-coloured text (`--accent-text`) is darkened (lightened in dark mode) to 4.5:1. The Flutter app's "Standard" style is the same mapping (`palettes.dart` `pearlLight`/`pearlDark`, `tokens.dart` `AppColors._pearl`).

| Variable (Tailwind) | Role |
|---|---|
| `--bg` | The page: pearl #F7FAFC, Aurora Night #0E161B |
| `--text` (`fg`), `--text-muted` (`muted`) | Ink #172530 and blue-grey #5A6B75 (dark: #E8F1F4, #9DB0BA), AA on every surface. `gray-*` is mixed from these |
| `--accent` (`accent`), `--on-accent` (`on-accent`) | The chosen accent: toggles, focus, selected marks, highlights; `--on-accent` is near-black or white, whichever reads. Accent text (`text-accent`) is `--accent-text`, the accent darkened to 4.5:1 |
| `--container` (`container`), `--on-container` (`on-container`) | The accent's soft tint (12% of the accent on the card; 22% in dark mode) with the accent darkened to 4.5:1: selected chips, the Theme select |
| `--btn-bg`, `--btn-fg` | The solid button: the accent with white text (or near-black, whichever reads). `bg-accent` buttons and links get it automatically |
| `--secondary` (`secondary`), `--accent-2` (`accent2`) | Sarvix's ink-2 (unselected sidebar icons), the accent's lighter partner (charts, badges) |
| `--surface` (`surface`), `--surface-2` (`surface-muted`), `--surface-3` (`surface-strong`) | Cards (white, #18181B dark); inputs, chips and inner panels (Sarvix's soft); progress tracks and disabled controls (soft-3) |
| `--border` (`line` / `border`) | Sarvix's line: hairlines |
| `--sb-*` (`sb`, `sb-muted`, `sb-dim`, `sb-active`, `sb-active-fg`, `sb-line`, `sb-hover`, `sb-input`) | Sidebar only; derived from the above, plus `--sb-border` for its edge |
| `--nav-bg`, `--nav-indicator` | Phone navigation bar (the card colour) and its selected pill (the container) |
| `--income`, `--expense` (`income`, `expense`) | Income green and spending red, HCT hues 145 and 25, AA on every surface |
| `--danger`, `--success`, `--warning` | Status colours; never themed |
| `--tint-yellow/mint/pink/lilac/peach` | Category card backgrounds, mixed toward the card colour |

**Settings > Appearance:**
- **Accent colour:** Teal (the default), Blue, Violet, Rose or Amber. An accent saved before Pearl shows as teal.
- **Theme:** Light, Dark or System.

They are saved per account: `User.accentColor` (null = teal) and `User.theme`; `User.palette` is always `sarvix` now. An inline script paints them before first paint. `<html>` carries `data-palette="sarvix"` (also from the server), `data-mode` and `data-theme`. Tailwind `dark:` variants key off `[data-mode="dark"]`.

**Rules:**
- Every accent and mode passes WCAG AA (`npm run check:palettes`).
- CI fails on a purple/indigo literal outside `src/theme/` (`npm run check:colors`). Sarvix's violet accent and the category colours live in `src/theme/`.
- Category colours (expense categories, workout types, file kinds) are fixed, distinct hues, not scheme colours.

## 3. Typography
**Metropolis** (public domain) for all text and headings, as `--font-app` (`app/fonts/`, self-hosted; `--font-heading` points at it). Sarvix shows nothing above semibold, so only weights 400–600 are loaded. The Flutter app bundles the same version (11.000) in 400, 500 and 600 (`apps/mobile/assets/fonts/`) and its theme (`lib/theme/app_theme.dart`) tops out at 600 too; there is no Bold to fall back to. The Sarvix brand is locked: the SARVIX CORE wordmark is Bruno Ace SC (`.brand-wordmark`, one weight made bold by a thin outline in the text's colour) and the tagline Rajdhani 600 (`.brand-tagline`), as in the original logo; nothing in Settings changes them. All four are served from the app (`next/font`, `app/layout.tsx`), never from Google at run time. Budget (Sarvix's own build) and the Flutter app use Metropolis throughout. My Journey (`/profile/journey`) styles its title and subtitles with `.brand-wordmark` and `.brand-tagline`, and its hero takes one of three atmospheres built only from scheme tokens: Dawn `bg-tint-peach`, Day `bg-tint-yellow`, Twilight `bg-on-container text-container` (`container` / `on-container` swapped in dark mode, so night stays dark). The Living Realm map is an illustration, so like the category colours its landscape (hills, river, buildings, gold, lanterns) uses fixed hues from `theme/realmPalette.ts`, one palette per atmosphere, with gradients only inside that picture; its pills, sheets and buttons stay on scheme tokens. Nowhere else uses any of this. The startup screen (`components/brand/AppSplash.tsx`) plays "Head forms" inside the app (not on the sign-in pages), once per browser tab and again right after signing in, on the palette's own background:
- Brand Kit V3.2's swirl-S mark (`public/brand/v3/mark-256.png`, the kit's transparent PNG, never redrawn) settles and turns into place.
- SARVIX CORE rises, a light sweeps across the mark, and five dots orbit underneath.
- Every logo, launcher icon, splash and badge comes unchanged (or only resized) from Brand Kit V3.2: web `public/brand/v3/`, `public/icons/`, `app/favicon.ico`, `app/icon.png`, `public/splash/` (`scripts/make-splash.mjs`), `public/badge.png` (the kit's Android monochrome layer in white, as Android draws a badge's alpha only); Flutter `assets/brand/`, `assets/images/sarvix-logo.png`, Android `res/` (adaptive icon), iOS `AppIcon.appiconset`, `web/icons/`. Solar icons and the icon preferences never touch them.
- **Which kit file where:** `docs/brand/v3.2/INDEX.md` maps every place to its kit file and keeps the kit files not shown yet (the stacked lockups, the monochrome and flat variants, the traced SVG, the 3D concept, the desktop icons), each with what it suits. In-app marks are the transparent PNGs; launcher, store and PWA icons are the white-background icons; one-colour system uses (Android themed icon, notification badge) take the Android monochrome layer. Prefer the raster files to the trace-derived variants whenever both would do; never redraw or recolour the mark. The web manifest's `background_color` is the kit's `#FFFFFF`; `theme_color` is Pearl `#F7FAFC`.
- It lasts 3.2 s (at most 5 s): the same reveal at 0.6x its first pace, with the startup sound at the same pace. A tap, click or key after the first second skips it at once and stops the sound. Under reduced motion it holds still.
- The startup sound, "Ambient rise" (`startupSound.ts`, made with Web Audio), plays with it where browsers allow sound without a click: the installed app on a computer or Android. Elsewhere it is silent.
- The phone app's launch (ADR 0031): the native launch screen is the page colour (Pearl `#F7FAFC`, Aurora Night `#0E161B`, following the phone's setting) with the kit mark at 128 dp/pt in the centre (Android 12+ `values-v31` splash, older Android `launch_background`, iOS `LaunchScreen.storyboard`). Flutter's first screen (`_Checking`, `kLaunchMark`) shows the same picture and its first frame waits (at most 500 ms) until the logo is decoded, so nothing flashes or moves; a spinner joins only after 800 ms, and the app crossfades into sign-in or Home. No animated logo plays yet.
- Four startup motion concepts (Continuum Flow, Precision Assembly, Signature S, Prism Bloom) animate the kit mark's own seven segments (`assets/brand/motion`, cut by `scripts/make-logo-layers.mjs` without redrawing), so each ends on the exact mark. They are previews only: Appearance › Startup motion in debug builds, and `docs/logo-motion/index.html`. None is active until the owner picks one.
- **Titles:** large and bold. Page titles come from `PageHeader`: 32px (38px from `sm`), centred, with a 64px tinted bar (`bg-container`, 24px title) pinned at the top once the title scrolls away.
- **Body text:** 15–16px.
- **Helper text:** 13–14px in `muted`.

Hierarchy comes from size and weight. Monospace is kept only for keyboard keys, text-file previews and the numbers printed on card pictures.

## 4. Component Styling
- **Cards:** `bg-surface rounded-card` (20px), with Sarvix's soft all-round shadow from `--shadow`. There are no borders and no sheen.
- **Radii in practice:**
  - `rounded-card` (20px) for cards;
  - `rounded-full` for pills, sidebar items, chips and round buttons;
  - `rounded-[15px]` for text fields (Sarvix's TextInput);
  - `rounded-[20px]` for big buttons.
- **Buttons:**
  - `bg-accent` buttons and links render as Sarvix's Button (secondaryContainer pill, `--btn-bg`/`--btn-fg`) and shrink to 95% when pressed.
  - Secondary actions use `bg-surface-muted`.
  - All interactive elements transition in 160–200 ms.
- **Inputs:** filled `bg-surface-muted`, no border, rounded; focus shows the accent ring.
- **Sarvix's building blocks** (`components/ui/`):
  - `PageHeader`: every page's title (see Typography).
  - `FilterPills`: selection chips, the chosen one `bg-container`, the rest `bg-surface-muted`.
  - `Segmented`: a short choice (currency, view, filter) as Sarvix's tab selector, a `bg-surface-muted` track with the chosen option in `bg-container`. Don't hand-write toggle groups.
  - `Amount`: money in is `text-income` with ▲, money out `text-expense` with ▼; the arrow replaces the sign. `--income`/`--expense` are deepened in light mode for contrast.
  - `LookBadge`: something's category picture or emoji on its colour tile (To-Do lists, note tags, trips, file folders, ID types, loans, investments, cash). Tap it to change the look; saved per data owner in `ItemLook` (`/api/looks`, `lib/looks.ts`). It is a button, so place it beside a row's button or link, never inside.
  - Display settings (Settings › Preferences › Formatting and › Appearance › Accessibility & motion, `DisplayProvider`): `[data-contrast="more"]` darkens muted and grey text, `[data-motion="off"]` stops CSS motion (Minimal stops framer-motion movement), and compact headers make `PageHeader` the tinted bar from the start. `CountUp` honours Number animation.
  - `Fab`: the page's main add action, a 60px (70px from `md`) rounded square in `secondary` at the bottom right. Put it last on the page; one per page.
- **Switches:** Sarvix's switch (`MacToggle`): an accent track with an on-accent thumb when on; outlined when off.
- **Laptop layout (md and up):** Sarvix's frame (ADR 0024) on a grey ground: the top bar across the top (`components/TopBar.tsx`: the brand, the groups from `groupsOf` in `sidebar/nav-config.ts` as tabs, search, quick add, the bell and the account menu with Account, Settings and Sign out), the round rail at the left (`components/Sidebar.tsx`) and each page's rounded panel (`bg-[var(--bg)]`, 36px corners). Cards are flat (`--shadow-card`, `theme/sarvix.css`). Page headers are left-aligned with a breadcrumb of the page's section (`sectionOf`, `sidebar/nav-config.ts`).
- **Rail (laptops):** a `.sb-glass` pill of 42px circles: every page's 18px icon (its name as a tooltip and for screen readers), a thin line between groups, the To-Do due count as a badge; then light/dark, Vault (or Account for a member), Settings and a red Sign out. It stays in view as the page scrolls and scrolls inside itself on a short window.
  - The phone's More drawer keeps 24px icons with 16px labels, the module search and the profile with the buddy.
  - The selected item is a round `bg-sb-active` pill that glides (tween, no spring).
- **Phone navigation bar:**
  - Four destinations: Home, Money, Calendar, To-Do, then More.
  - The selected one has a 64×32 `--nav-indicator` pill behind its icon and a bold 13px label.
  - More opens the full list as a drawer.
- **Summary cards and list rows** (first on Flutter Home, Dec 2026; use them for any dashboard card):
  - A summary card leads with one figure (32px, tabular), its label above and one muted line under it. Secondary figures (20px) sit under a divider, two side by side, stacked when a column would be narrower than about 11 characters (a narrow phone, large text).
  - A card's title and count wrap as a pair: with large text the count moves under the title, which never breaks mid-word.
  - A list row is a 40px picture (category tile or merchant circle), the name (up to two lines) over one muted line (date · category, or renewal · cycle), and the `Amount` at the end. The row measures its amount: when that leaves the name under about 9 characters of room, the amount moves under the name.
  - Money is never shortened or shrunk to fit. A figure wider than its line wraps between digit groups (Flutter `breakableNumber`, `Amount(wrap: true)`).
  - In-page cards are plain cards (Flutter `SurfaceCard`); the floating style below is never a page's own card.
- **Floating layers** (dialogs, popovers, command palette, toasts): `.liquid-glass`, which is now solid like Sarvix's popups (page background, deep soft shadow). Never stack them.
- **Icons:**
  - Interface icons are **Solar** (480 Design, CC BY 4.0; ADR 0030), one registry for both apps (`components/icons/solar.registry.json`): `<AppIcon name="..." />` on the web, `SarvixIcon(SIcon.x)` in Flutter. Settings › Appearance › Icons offers the six styles (Broken, Line duotone, Linear, Outline, Bold, Bold duotone) and three colour modes; the default is **Bold duotone, Colorful**. Icons draw in the text colour (currentColor), Solar's duotone parts at their own opacity.
  - Icon colour: places in the app (navigation: the rail, the Menu grid, the phone's capsule and drawer; `module`) take their module's hue in Colorful (`--mod-N`, the category colours moved to 3:1 on cards and page), the accent in Theme adaptive, the text colour in Monochrome. Everything else keeps the text colour; status icons keep their meaning colours (warning, delete, money in and out) in every mode, and on an accent or status fill an icon takes the fill's text colour.
  - State cues never depend on the style: a favourite's filled star and the money arrows pin one Solar style. Arrows along the reading direction mirror in right-to-left text. Icons don't animate by default; a control may move its own icon (the rail's hover nudges, `theme/sarvix.css`).
  - Not interface icons: logos, the launcher icon and splash, category pictures, charts, illustrations and artwork, emoji and system controls (`scripts/check-icons.mjs` lists the web's).
  - Category pictures are separate: an artwork pack on one of six background shapes chosen in Settings › Appearance › Category icons (`lib/categoryLook.ts`, docs/category-icon-packs.md). A record whose picture name the device doesn't bundle shows one found from its name (Flutter `pictureFor` in `widgets/category.dart`), never a generic glyph.
  - Country flags are circles (Travel); brand, merchant and account logos are circles too.
- **Focus:** a 3px ring of `--focus-ring` (accent at 55%) with a 2px offset. Never remove it.
- **Motion** (web `lib/motion.ts` and `theme/sarvix.css` at 5/10; Flutter `Motion` in `lib/theme/tokens.dart` at 6/10, ADR 0006):
  - Motion shows meaning (grouping, order, cause, change), never decoration.
  - One focal animation at a time; the rest holds still.
  - Change a thing in place rather than swapping it out (the wallet cards fan out of the same pocket).
  - Nothing moves while text is being read.
  - Ease out and settle. Everyday UI never overshoots; a drawer or sheet let go mid-drag keeps the finger's speed on a critically damped spring (`SPRING`, no wobble). The light overshoot (`SPRING_CELEBRATE`) and squash or follow-through (at most 4%) are kept for rare moments such as a reached goal (ADR 0029, M04, M11, M19).
  - Scroll may drive only a header's collapse or a progress mark (O36); nothing decorative follows the scroll.
  - Timing tokens (ADR 0029, M14; `lib/motion.ts` `DUR`, Flutter `Motion`, compared by `check:motion`): press 100 ms, icon 150, hover 130, tab 200, route 250, popover 170 (from its trigger), dialog 230 in and 160 out, sheet 280, drawer 270, shared element 320, stagger 35 ms over at most six items. Tabs and keyboard-opened layers (the command palette) switch without animation: they're used too often.
  - With reduced motion on, the same things appear in the same order without moving (at most a 120 ms fade).
  - Web at 5/10: a page fades in over 0.25 s (opacity only, so fixed layers stay put); its cards rise 12 px one after another, 45 ms apart, up to the sixth (only cards there in its first 0.8 s; later ones show at once); KPI numbers count up from 0 the first time they show, then glide to new values; bars grow in from their base and then glide; rail and top-bar icons lift on hover (mouse only) and press in on tap. Animations Minimal keeps the fades and drops the movement; Off and reduced motion show everything at once.
  - Demo mode (`lib/demoLive.ts`, off since 2026-11-21): when on, numbers and bars drift a little every 3.5 s, on screen only, under a "Demo data · live" badge in the top bar (phones: under the page title). It breaks "nothing moves while text is being read", so it stays off for real use.

## 5. Layout Principles
Generous padding, large radii, card-based grid. Group related content in a single card; separate groups with consistent gaps rather than dividers.
A panel inside a card uses `rounded-inner` (the card's radius less 12px), so the corners nest (P02).

**The ten screen rules (ADR 0029, P07; checks in `docs/pearl-aurora/ux-laws.md`).** Every screen built or changed follows them:
1. Every tap target is at least 44px (a smaller control gets `hit-44`, which widens the target without changing the look).
2. Body text and text fields are at least 16px on phones (`text-base`, `lg:text-sm` on laptops), so iPhones don't zoom.
3. A label sits close over its own field; fields have more space between them, and groups more again.
4. Anything that takes longer than about 400ms shows that it's working right away (a pending label or spinner).
5. No list or menu of more than about seven items without grouping it.
6. Text contrast is at least 4.5:1 against its background (`check:palettes`).
7. Related settings sit together in one container.
8. The most important items go first or last.
9. The app carries the complexity: sensible defaults, no busywork.
10. Flows with steps show how close people are to done.

And the seven laws behind them: work the way people's other apps do (Jakob), one clear thing to do (Hick), neutrals on about 60% of the screen and the accent on about 10% (60-30-10), one element that stands out (Von Restorff), finished-looking alignment and spacing (aesthetic-usability), a good finish (peak-end) and visible progress (Zeigarnik).

## 6. Depth & Elevation
Pearl's cards sit on a soft two-layer shadow (`--shadow-card`: `0 7px 20px` ink at 6% plus a 1–2px edge; dark mode a deeper black at 35%, `theme/sarvix.css`). High contrast swaps it for a visible outline. The two shadow tiers below remain, coloured `--shadow-color`, and pop-ups use a deeper soft shadow (`--sx-pop`):
- **`boxShadowGeneral`** for cards: `--shadow`, `0 0 20px 8px`. Tailwind `shadow-md`, `shadow-lg` and `shadow-xl` map to it.
- **`boxShadowSharp`** for small controls and the phone bar: `--neu-sm`, `0 0 2px 2px`, Tailwind `shadow-sm`.

`shadow-inner` and `shadow-pressed` are none. Floating layers add a deeper drop shadow. Don't add other shadow tiers.

## 7. Do's and Don'ts
- Do use CSS variables and Tailwind token classes (`bg-accent`, `bg-container`, `text-muted`, `text-income`).
- Do support both themes and every accent for every new component; test dark mode.
- Do keep text at WCAG AA contrast (4.5:1).
- Don't introduce new brand colours, gradients or font families.
- Don't use borders, glass blur or gradients on in-page chrome; depth comes only from Sarvix's shadows.
- Start every page with `PageHeader`, outside the page's padding; don't hand-write `<h1>` titles.

## 8. Responsive Behavior
Tailwind breakpoints; the main breakpoint is `md`.
- **At `md` and up:** the sidebar is sticky on the left, full height, with modules under small section headings.
- **Below `md`:** Sarvix's bottom navigation bar replaces it. `<main>` is padded by 80px plus the safe area, and toasts sit above the bar.

Cards stack single-column on small screens. Touch targets are at least 44px.

## 9. Agent Prompt Guide
"Build this as a card (`bg-surface rounded-card`), use a `bg-accent` button for the primary action (it renders as Sarvix's solid pill) and a `tint-*` background for category emphasis. Follow DESIGN.md; verify light and dark with more than one accent."
