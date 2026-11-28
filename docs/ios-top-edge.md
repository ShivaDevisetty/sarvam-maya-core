# Text near the top looked blurry on iPhone (installed app)

**Reported 27 Nov 2026:** on iPhone, the page title row (title, refresh, bell, account photo) looked soft while the
subtitle, forms and the bottom bar were sharp, on several screens.

## What the code shows

- The app puts no blur on headers or pages: no `backdrop-filter`, no `filter` on text, and the page entrance only
  fades opacity (`app/(dashboard)/template.tsx`). The pinned title copy in `PageHeader` is transparent until you scroll.
- The installed app draws under the status bar (`statusBarStyle: "black-translucent"`, `viewport-fit=cover`). Each page
  header padded its first row by exactly the safe-area inset, so the title row started right at the status bar's edge,
  where iOS paints its top-edge effect in installed web apps.
- Home had no safe-area padding at all (`pt-6`): its greeting and bell sat under the status bar. Full-height phone sheets
  (the add drawer) started 8 px from the top, under it too.

## The change

One clearance, `--sx-safe-top` in `app/globals.css`: the safe-area inset everywhere, plus 38 px when the app runs from
the Home Screen on an iPhone held upright (`display-mode: standalone`, `-webkit-touch-callout` support, portrait). Every
place that cleared the status bar uses it: `PageHeader` (normal, compact and pinned), Home, the phone drawer, the support
drawer and full-height sheets. Safari tabs, Android, iPad landscape and laptops keep the plain inset.

## Still to confirm on an iPhone

Desktop emulation can't show how iOS paints the installed app's status bar, so check on a real iPhone, installed from
the Home Screen, upright:

1. Home, Notes, Cashflow, Vault and Settings: the title row (and Home's greeting) sharp, at rest and after scrolling.
2. The pinned bar after scrolling: title readable, not clipped, no jump when it appears.
3. The add drawer and the phone menu: title and close button sharp and below the status bar.
4. Light and dark mode.
5. If the row is still soft, raise the 38 px in `globals.css`; if there's too much empty space, lower it. Safari in a
   tab should look as before.

## 28 Nov 2026: reported on mobile PWAs generally, not only iPhone

Checked in the code, nothing found that would soften text on a phone:

- Filters: no `filter` or `backdrop-filter` on headers, pages or the phone bar; the only `backdrop-blur`s are the shade
  behind pop-up windows.
- Transforms: the page entrance animates opacity only (`template.tsx`); the cards' rise (`sx-rise`) fills backwards, so
  no transform stays after 0.3 s; the pinned header's `-translate-y-2` applies only while it is hidden.
- Fonts: Metropolis 400, 500 and 600 are loaded and `sarvix.css` caps bold at 600 on every account (always the Sarvix
  palette), so the browser never synthesises a bold.
- Scaling: `initialScale: 1`, `width: device-width`, no `zoom`, `-webkit-text-size-adjust: 100%`.
- Install: `display: standalone`, portrait; iPhone splash screens are static images that leave once the page paints.

Not found in code, so not changed. Still needed: a screenshot from the phone that shows it, with the phone model,
browser (Chrome, Samsung Internet, Safari) and whether the app was opened from the Home Screen. The iPhone clearance
above (`--sx-safe-top`) stays as it is, and isn't live until the feature branch is released.
