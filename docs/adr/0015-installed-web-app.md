# 0015. The web app, installed, on every device

- Status: accepted
- Date: 2026-11-07

## Context

The owner wants one app on every device: the Next.js web app, installed from Safari on iPhone and from Chrome on
Android. The Flutter client (ADR 0006) is frozen until it's retired. The web app already had a manifest, a service
worker that kept only the offline page and icons, and Web Push. It lacked iPhone launch screens, a way for an installed
app to pick up a release, install offers, and cache clearing at sign-out.

## Decision

- **Manifest** (`app/manifest.ts`): "Sarvix Core" / "Sarvix", `start_url` `/dashboard` (the server sends members on to
  Spending), standalone, the stag icons, and the default scheme's page colour. The live `theme-color` still follows the
  account's palette.
- **Service worker** (`public/sw.js`): caches only the fixed public files in `SHELL_ASSETS` (`lib/pwa.ts`) and serves
  them only offline. Pages and API data always come from the network, so nothing private is ever stored on the device.
  `check:pwa` fails if its list names a page or API, or if it ever stores a fetched response. Signing out
  (`lib/signOutClean.ts`) empties every cache.
- **Releases:** each build registers `/sw.js?v=<commit>`. The new worker waits; the app shows "New version available,
  tap to refresh", which tells it to take over and reloads. A script chunk that fails to load after a release (Vercel
  Hobby has no skew protection) shows the same prompt. `/sw.js` is served `no-store`.
- **iPhone:** launch screens for ten screen sizes in light and dark (`scripts/make-splash.mjs`,
  `src/data/splash-devices.json`), a black-translucent status bar with safe-area padding (already in `PageHeader`), and a
  one-time "Share, then Add to Home Screen" hint in Safari.
- **Android:** the browser's install offer is caught once and shown as a dismissible banner, and as a card on Account.
- **Push:** Web Push (VAPID) as before. Android works in the browser and installed; iPhone only once installed
  (iOS 16.4 or later), which is why the alerts banner appears only there. ntfy stays retired (ADR 0005).
- **Phone feel:** no tap flash, no long-press menu on controls, no overscroll bounce when installed, and 16px fields on
  touch screens so iPhone doesn't zoom.

## Alternatives considered

- **Cache pages and data for offline use:** they hold private records, and a shared phone must not keep them.
- **next-pwa / Workbox:** a dependency for a 90-line worker that must stay this narrow.
- **Generate launch screens at request time:** a function per launch; static files cost nothing.

## Consequences

- Offline, the app shows the offline page; nothing is readable without the network.
- A release reaches an installed app the next time it's brought to the front, after one tap.
- New iPhone screen sizes need a line in `splash-devices.json` and `node scripts/make-splash.mjs` (in `apps/web`).
