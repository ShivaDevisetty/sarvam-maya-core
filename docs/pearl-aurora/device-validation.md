# Pearl Aurora: checks that need a real device

Ten of the 51 scenarios can't be run by CI. None of them is marked passed until a person runs it on the hardware named
and writes the result in `tests.md` (date, device, OS version, result, anything odd).

**Why ten, not the kit preview's six.** The preview listed T23, T37, R04, R05, R07 and R08. Building the work added
four: T24 (Lighthouse needs a site other than production, and the prototype phase has none), T35 (the system Back
gesture and a pointer that's cancelled mid-drag happen on a phone, not in CI's browser), T41 (start-up time is only
meaningful on a phone) and R06 (CI runs Chromium only, so Safari and Firefox go unchecked). T24 is now partly covered
by CI's Core Web Vitals measurement (`e2e/vitals.spec.ts`), which is lab data, not Lighthouse.

## Before starting

- **Android:** build the APK with the **Android APK** workflow on the release commit (Actions › Android APK › Run) and
  sideload it. For timing checks, also build a profile build from a laptop with Android Studio:
  `flutter run --profile` in `apps/mobile` with the phone connected (USB debugging on).
- **iPhone:** the iPhone app is the installed web app (PWA): open the live site in Safari › Share › Add to Home Screen.
  A native iOS build needs a Mac with Xcode (not available).
- Sign in with a test member account, never the owner's real data, unless the check says otherwise.

## The ten

| ID | What to check | How | Passes when |
|---|---|---|---|
| T23 | Frame timing on Android | Profile build; open DevTools › Performance; open Menu, the drawer, a sheet and Cashflow's charts 5 times each | No frame over 16 ms on a 60 Hz phone (8 ms on 120 Hz) in steady use; the first open may compile shaders once |
| T24 | Lighthouse scores | When a non-production site exists: chrome-devtools `lighthouse_audit` (CLAUDE.md), mobile mode, on Home, Cashflow, Notes, Settings | Performance ≥ 90, Accessibility ≥ 95, Best practices ≥ 95; until then, CI's vitals: LCP under 2.5 s laptop, CLS under 0.1 |
| T35 | System Back and cancelled pointers | Android 14+ phone with gesture navigation: swipe back from a module, from the Menu grid, from an open sheet, and from Quick Expense with an amount typed. iPhone: edge swipe on the same | Back previews the page underneath (predictive back), returns to the tab, closes the grid first; with typed text it asks "Discard your changes?"; a drag cancelled by a second finger leaves nothing half-moved |
| T37 | Battery and memory | Android: Settings › Battery usage after 30 minutes of normal use; Android Studio's Memory profiler while opening and closing the drawer 50 times | No noticeable drain at rest; memory returns to its level after the drawer closes (no climb) |
| T41 | Start-up time | Cold start the APK 5 times (swipe it away first); time from tap to Home showing data | Median under 2 s on a mid-range phone; the splash shows the Brand Kit mark |
| R04 | The APK on the owner's Android phone | Install the release APK; run through Home, Notes, Cashflow's five areas, Vault, Menu, drawer, favorites (star, reorder, swipe away), Quick Expense, a goal | Every screen opens, nothing overflows, haptics fire on save, switches and refresh only |
| R05 | iPhone | Installed web app on an iPhone: the same walk-through; rotate to landscape once | Safe areas respected (notch, home bar), no zoom when typing (16 px fields), the edge swipe goes back |
| R06 | Other browsers | Safari (Mac or iPhone) and Firefox on the live site, read-only: Home, Settings, a sheet, the Menu grid at phone width | Same layout as Chrome; sheets slide; right-to-left (Region & Formats) mirrors the layout |
| R07 | A low-end Android phone | The APK on a 2–3 GB RAM phone; open Home, Cashflow, the drawer | Usable; if frames drop, the app's own measurement turns decoration down (no wash or staggers) |
| R08 | 60 Hz and 120 Hz | The same walk-through on one phone of each | Motion is smooth on both, with nothing tied to a frame rate (every duration is in milliseconds) |

## Accessibility on a device (with T22)

- **Android TalkBack:** turn it on; swipe through Home, the drawer, a peek (double-tap and hold a Menu tile), the
  celebration (announced once). Every control has a name; Back closes overlays.
- **iPhone VoiceOver:** the same on the installed web app; the Menu grid, the drawer and a sheet are announced as dialogs.
- **Large text:** Android font size at its largest and iPhone Larger Accessibility Sizes; nothing cut off (CI covers
  320 px at 200% text already).
- **Reduce motion:** on, then open the Menu grid and a module: things appear without sliding or growing.

Write each result in `docs/pearl-aurora/tests.md` with the device and date; a failure gets a P-item in `docs/pending.md`.
