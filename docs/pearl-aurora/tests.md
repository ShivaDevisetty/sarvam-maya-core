# Pearl Aurora: the 51 test scenarios

T01–T41 come from the Motion Standard's verification matrix, R01–R10 from its runtime evidence list. A scenario is Passed
only with the evidence named; a browser or emulator result is never counted as a device result.

- Passed: 29
- Blocked by environment: 10
- Not run: 7
- Partly: 4
- Not applicable: 1

| ID | Scenario | Status | Evidence or what it needs |
|---|---|---|---|
| T01 | Phone Home → Menu via bottom tab | Passed | Web stages 47528806884: phone e2e 'Menu opens the module grid'; Flutter tests (574, local): session_test |
| T02 | Hamburger → shortcuts drawer; drag close/cancel | Passed | Web stages 47528806884: drawer opens and closes; Flutter tests (574, local): edge swipe opens the drawer, Close menu |
| T03 | Menu module tile → authorized route | Passed | Web stages 47528806884: grid tile opens /tasks; Flutter tests (574, local): My IDs opens full screen |
| T04 | Member restricted tiles/routes | Passed | Flutter tests (574, local): member grid; check:destinations; smoke: member pages refused |
| T05 | Primary tabs rapid switching and back | Partly | Flutter keeps tab pages alive (IndexedStack); no rapid-switching test yet |
| T06 | Secondary module → Menu/back/Home | Passed | Flutter tests (574, local): back from a module returns to its tab, then Home |
| T07 | Favorites empty/nonempty, stale IDs | Passed | check:shortcuts; smoke (own lists, member filtering, 409, sub-paths refused); web e2e star |
| T08 | Recent items, account switch | Passed | smoke: lists are per account; Flutter clears them at sign-out (code review fix) |
| T09 | Search only within scoped search | Passed | Web stages 47528806884: smoke search cases (existing) |
| T10 | Settings via gear, drawer, account | Passed | Web stages 47528806884: Settings e2e; drawer links to Settings or Account |
| T11 | Settings unimplemented rows not advertised | Passed | Web stages 47528806884: Settings e2e (placeholders shown as unavailable) |
| T12 | Right panel before vs after | Not applicable | The existing detail panels are kept as they are (kit: preserve, no redraw) |
| T13 | Save failure / double tap | Passed | Favorites put back on refusal (Flutter shortcuts_test); existing idempotent saves in smoke |
| T14 | Modal delete cancel/confirm, focus return | Not run | No new focus-return test for delete dialogs |
| T15 | Bottom sheet: small screen, keyboard, drag | Passed | Web stages 47528806884: a sheet closes when its handle is dragged; Flutter tests (574, local): upgrade sheet at 320 x 568, 200% text |
| T16 | Toast only after completion | Not run | No dedicated test |
| T17 | Popover anchor, edges, rotation | Not run | No dedicated test |
| T18 | Loading, empty, error, retry | Passed | Flutter tests (574, local): loading, failure and empty states (existing) and the empty Bills area |
| T19 | Light/dark, accents, contrast | Passed | check:palettes (every accent, both modes, Flutter parity); Flutter contrast tests |
| T20 | Text 200%, orientation, RTL | Partly | 200% text and 320 px pass (Flutter worst-case tests); RTL is not supported on the web yet |
| T21 | Reduced motion | Passed | Flutter tests (574, local): reduced motion shows final values; page transitions step aside |
| T22 | Screen reader / keyboard | Partly | Web stages 47528806884: axe on every page; screen-reader pass by hand not done |
| T23 | Flutter profile build performance | Blocked by environment | Flutter profile build on an Android phone |
| T24 | Web production performance | Blocked by environment | Lighthouse needs a non-production site; the prototype phase has none |
| T25 | USD/INR conversion, negative signs | Passed | check:currency, smoke (existing) |
| T26 | Quick Expense, subscriptions, reconciliation | Passed | Web stages 47528806884: smoke and e2e (existing) |
| T27 | Vault/web-only fallback | Passed | Flutter tests (574, local): modules the phone lacks open on the web |
| T28 | Release gate unchanged | Passed | PROD workflow unchanged; check:reviews |
| T29 | All M01–M19 decisions recorded | Passed | docs/pearl-aurora/register.md lists M01–M19 |
| T30 | Reversal from current position | Not run | No reversal-from-current-position test yet |
| T31 | Hidden controls unfocusable | Partly | Web stages 47528806884: axe; no dedicated hidden-control focus test |
| T32 | Guard at stack top | Not run | No dedicated test |
| T33 | Role changes, stale shortcut IDs | Passed | check:shortcuts (role filtering of saved lists); smoke |
| T34 | Reduced motion mid-transition, lifecycle | Not run | No lifecycle test |
| T35 | Collision, RTL, resize, pointer cancel, OS back | Blocked by environment | Needs a device for OS back and pointer cancel; RTL unsupported |
| T36 | No artificial delay | Passed | Reviewed: no artificial delays (the 1.5 s recent wait writes in the background, never blocks the UI) |
| T37 | Battery, memory plateau, 30 cycles × 3 runs | Blocked by environment | Battery and memory on a phone |
| T38 | Real screenshots light/dark/text/landscape | Passed | Web stages 47528806884: screenshots of every page, phone and laptop |
| T39 | All 20 pattern dispositions | Passed | register.md lists I01–I20 |
| T40 | Licences, dependency diff, protected flows | Passed | check:credits; no new dependency; Brand Kit files byte-for-byte |
| T41 | Cold/warm start, slow network, offline, big lists | Blocked by environment | Start-up timing on a phone; slow-network and offline paths exist in code |
| R01 | Flutter compilation | Passed | flutter analyze: no issues |
| R02 | Flutter automated tests | Passed | 574 Flutter tests pass locally |
| R03 | Next.js integration tests | Passed | Web stages 47528806884 |
| R04 | Physical Android | Blocked by environment | The owner's Android phone (APK) |
| R05 | Physical iOS | Blocked by environment | A Mac for iOS |
| R06 | Cross-browser | Blocked by environment | CI runs Chromium only |
| R07 | Low-end device profiling | Blocked by environment | A low-end Android phone |
| R08 | 60/120 Hz frame measurements | Blocked by environment | A 60 Hz and a 120 Hz device |
| R09 | Live repository compatibility | Passed | CI on the feature branch |
| R10 | Production readiness | Not run | production-audit runs at the release gate |
