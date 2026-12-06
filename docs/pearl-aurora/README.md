# Pearl Aurora: the design and motion framework

ADR 0029 is the decision. This folder holds what the owner asked to keep for future work (U01, U16, U26):

- `register.md`: the 118 approved capabilities and the status of each.
- `tests.md`: the 51 scenarios (T01–T41, R01–R10) with their latest evidence.
- `ux-laws.md`: Home and Settings checked against the seven UX laws and ten screen rules (P07), and the dashboard's
  seven fixes (P02).
- `validation.md`: the squint, five-second and delete tests (P08) and visual regression (O09).
- `device-validation.md`: how to run the ten checks that need a phone, an iPhone or other browsers.
- `rive-assessment.md`: Rive checked against the owner's conditions (O20), and what covers it instead.
- The prompts below, for later UI tasks.
- The decision log of the untangle audit is in `../audits/2026-12-04-untangle-navigation-tokens.md`.

The source material (the Design Playbook kit, the SARVIX Global Motion Standard V2.1, Brand Kit V3.2 and the interactive
preview) stays with the owner, outside the repository; memory points to it.

## Where things live

| What | Web | Flutter | Check |
|---|---|---|---|
| Colours | `src/theme/palettes.ts` (`ACCENTS`, `NEUTRALS`, `schemeVars`) | `lib/theme/palettes.dart`, `tokens.dart` (`AppColors._pearl`) | `check:palettes` |
| Depth, wash, hero | `src/theme/sarvix.css` | `AppColors.cardShadow` | `check:tokens` |
| Motion (M14) | `src/lib/motion.ts` (`DUR`, `EASE_OUT`, `SPRING`) | `Motion` in `tokens.dart` | `check:motion` |
| Icons (ADR 0030) | `components/icons/solar.registry.json` -> `AppIcon`, `public/icons/solar/` | `SarvixIcon`, `theme/solar_icons.dart`, `assets/icons/solar/` | `check:solar`, `check:icons` |
| Places | `src/lib/destinations.ts` | `kPrimary`, `kModules`, `kRoutes` in `shell/phone_navigation.dart` | `check:destinations` |
| Favorites, recents | `src/lib/shortcuts.ts`, `/api/preferences/shortcuts` | `ApiClient.shortcuts` | `check:shortcuts`, smoke |
| Brand (V3.2) | `public/brand/v3/`, `public/icons/` | `android/app/src/main/res/`, `assets/brand/` | |

## Prompts

**Master implementation.** Implement Pearl Aurora and the approved capabilities across the web (apps/web) and Flutter
(apps/mobile) apps as one initiative. Read CLAUDE.md, DESIGN.md, the PRD, the ADRs and `register.md` first. Use one
token source per platform. Keep pricing, the paywall, checkout, provider sign-in and public registration as labelled
placeholders: no gateway, no card fields, no entitlements, no new auth provider, no public sign-up endpoint. Keep
permissions, data isolation, the Vault rules and the product exclusions (no bank sync, no in-app AI, no payment
execution). Work on the feature branch, validate with Web stages and the Flutter tests, record reviews, and stop at the
release approval gate.

**A later UI task.** Use the relevant rows of `register.md`. Read the existing code and design first, make the smallest
safe change, reuse the tokens and components, and say for each relevant capability whether you adopt it and why. Show a
preview first when the change is visual. Keep navigation, permissions and data as they are. Validate at runtime and report
the evidence. Never deploy without explicit approval.

**Audit only.** Read `register.md`, ADR 0029 and the checks, then the code, read-only. For each row, give evidence
(file and line), current state against the target, risks, and missing tests. No edits, commits, pushes, CI runs or
deployments.

**Validation only.** Check the actual diff and commit against `register.md` and `tests.md`. Run the checks the
environment allows. Mark each scenario Passed, Failed, Blocked by environment or Not applicable, with evidence and
environment. Never mark a test you didn't run as passed. Hold the release if mandatory evidence is missing.

**Visual preview.** Before building, publish an interactive preview of the change on the real SARVIX screens with sample
data only: current against proposed; desktop, tablet, phone, Android and iOS; light and dark; reduced motion and RTL,
with decision controls. Label browser simulations as such.
