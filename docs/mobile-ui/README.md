# Phone navigation (web app and Flutter)

From the SARVIX CORE mobile UI package (`SARVIX_CORE_COMPLETE_PWA_FLUTTER_UI_SOURCE.zip`, 27 Nov 2026). The package was used as the
visual reference. Its demo apps and sample figures were not copied in. The real modules, data, roles and security are
unchanged. Laptops and wide Flutter windows keep their rail and sidebar as they were.

## How it works on a phone

| Part | What it does |
|---|---|
| Capsule | A floating pill with **Home · Notes · Cashflow · Vault · Menu**, on those four pages only. The open page is highlighted; Menu uses the four-shape Muse mark. |
| Drawer | Menu, or a swipe right from the left 24 px of a capsule page, opens **To-Do, Calendar, Fitness, My Journey, Wealth, Travel, Files, My IDs**. A swipe left, a tap outside, Escape or the device's Back closes it. |
| Modules | A drawer module opens full screen, without the capsule. Its header's back arrow returns to the capsule page last open. |
| Account | The photo at the top right of every page opens the full-screen Account page: the profile, then grouped rows and Sign out. |

A member sees only the pages a member may open (`memberCanOpen`), so Notes, Vault and the admin-only modules aren't
offered. The rules live in `apps/web/src/lib/mobileNav.ts` (web) and `apps/mobile/lib/shell/phone_navigation.dart`
(Flutter), and `npm run check:mobilenav` checks the web rules.

## Web app (installed PWA)

| File | Change |
|---|---|
| `src/components/Sidebar.tsx` | The phone bar becomes the capsule (`PRIMARY_IDS`). `theme/sarvix.css` already floats it as a pill. The drawer lists the eight modules (`DRAWER_IDS`) without the search box, Vault, Settings or Sign out. Back closes the drawer through a history entry, and a module opened from it replaces that entry. The edge swipe is added here. |
| `src/components/ui/PageHeader.tsx` | On phones: the account photo next to the bell, and a back arrow on full-screen pages. |
| `src/components/mobile/AccountChip.tsx` | The photo, from the layout's name and photo (database values). |
| `src/components/mobile/AccountMenu.tsx`, `src/app/(dashboard)/account/page.tsx` | The Account page's phone header and rows. The admin's rows (phones only) open the existing Settings sections, and Edit profile opens Settings › Profile. A member's are the page itself at every width: grouped like Settings, each row its own page (`/account?section=…`, `lib/accountSections.ts`), Notifications a placeholder. |
| `src/lib/mobileNav.ts`, `mobileNav.check.ts` | The page lists, last-page memory and swipe rules, with their check. |
| `src/app/(dashboard)/layout.tsx` | Provides the name and photo to the headers. |

The admin's rows on the Account page: Edit profile → `?section=account`; Sync & Backup → `sync`; Notifications → `notifications`;
Appearance → `appearance`; Privacy & Security → `security`; Settings; Help & Support → `contact`; About & Legal → `about`.
A member's: Appearance, Region & Formats, Notifications (placeholder), Privacy & Security, Storage, Help & Support,
Membership, Planned Features, About & Legal.

## Flutter app

| Destination | Phone screen |
|---|---|
| Home, Cashflow, To-Do, My Journey, Wealth, Files, My IDs | Native (unchanged) |
| Appearance | Native, from the Account page |
| Notes, Vault, Calendar, Fitness, Travel | **Web fallback**: a page that says the app doesn't have it yet, with a button that opens the web page in the browser. You sign in there as usual; there's no web view and nothing is kept on the phone. |
| Account | Native Settings (docs/settings-redesign): the account, Edit profile, Appearance, Notifications, Privacy & Security, Data & Storage, Sync & Backup, Help & Support and About, on the same routes as the web app's Settings. |

The app knows the account's email and role but not its name or photo, so the account button shows the email's first
letter. `lib/shell/app_shell.dart` uses the capsule and drawer under 900 px (`kWideLayout`); wide windows keep the
sidebar. Its icons are Solar (ADR 0030), from `apps/web/scripts/make-solar-icons.mjs`, the same registry as the web's.

## Screenshots

`screenshots/` holds the web app's phone screens at 390 × 844, built from the real components with no data (light and dark, three
accents), and `desktop-unchanged.png` at 1280 px. The logo image is missing in the drawer shots because the preview runs
from a file without the site. Flutter has no screenshots here: its screens are covered by widget tests instead (below).

## Checks run (27 Nov 2026)

- Web: `npx tsc --noEmit` with CI's unused-code flags; `npm run check:all` (53 checks, including `check:mobilenav` and
  `check:duo`); `npm run build`. The browser tests parse (`playwright test --list`); they run only in CI's Stage 2.
- Flutter: `flutter analyze`; `flutter test` (173 tests, including the capsule, drawer, member filtering, edge swipe,
  account page, web fallback and Back).
- Not run: browser tests against a real app (CI only), a real phone, and the Android build (see the report).

## Not done

- Restyling every module's own page to match the package's screenshots. The modules already use the Sarvix design system,
  and this change covers the navigation, drawer and account pages.
- Native Flutter screens for Notes, Vault, Calendar, Fitness and Travel. Each needs its own work against the real APIs
  and permissions.
- Profile editing inside the Flutter app. It opens the web app's Settings › Profile.
