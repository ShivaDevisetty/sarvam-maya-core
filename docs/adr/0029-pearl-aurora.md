# 0029: Pearl Aurora is the app's look, with the approved navigation and motion standard

- Status: accepted (owner, 4 Dec 2026), built on the branch; supersedes 0024's colours, depth and motion rules
- Date: 2026-12-04

## Context

The owner approved the Pearl Aurora concept and 118 capability decisions from the Design Playbook kit and the SARVIX
Global Motion Standard V2.1, after reviewing an interactive preview of every screen. Sarvix (ADR 0024) gave the app
grey neutrals, a solid black button and flat cards. The approved direction is pearl surfaces, an ocean-teal accent, mint,
lavender and sky tints, soft depth and a still aurora wash. Brand Kit V3.2 replaces the stag mark.

The concept's teal (#078F8B) fails WCAG AA for text and for white text on buttons (3.95:1), and so does the middle stop of
its hero gradient (2.91:1).

## Decision

1. **One look, the same token sources.** Pearl replaces Sarvix in `theme/palettes.ts` (accents and neutrals),
   `theme/sarvix.css` (depth, wash and hero) and `apps/mobile/lib/theme/palettes.dart` and `tokens.dart`. There is no
   second token file or theme. The stored palette id stays `sarvix`, so saved preferences keep matching.
   - **Accents:** teal #067F7B (the default), blue #1F6FD1, violet #6655D1, rose #B8456D and amber #946000. Each passes
     AA with white text and as text on pearl, and at 3:1 as a toggle on Aurora Night.
   - **Fills only:** the bright concept tints, mint, sky, lavender, blush and honey.
   - **Checks:** `check:palettes` checks every pair and that Flutter's accents and neutrals equal the web's.
   - **Neutrals:** Pearl (light, #F7FAFC page, #172530 ink) and Aurora Night (dark, #0E161B page, #E8F1F4 ink).
   - **Hero:** the gradient is #0F6F86 → #0E7C80 → #127F7A (white text at 4.84:1 or more).
   - **Buttons and the open page:** main buttons are the accent's solid pill, and the open page in the rail is the
     accent's soft tint.
   - **Unchanged:** Metropolis stays at semibold at most; card radius stays 22.
2. **Depth.**
   - Soft two-layer card shadows.
   - A static aurora wash behind the page only. It uses no blur and no backdrop-filter, and never sits behind floating
     layers.
   - High contrast (the existing display setting) darkens secondary text and outlines cards.
3. **Motion (M14).** `lib/motion.ts` `DUR`, `EASE_OUT`, `SPRING` and Flutter's `Motion` hold the same values, compared
   by `check:motion`:
   - press 100 ms, icon 150, hover 130
   - tab 200, route 250
   - popover 170, dialog 230 (exit 160)
   - sheet 280, drawer 270, shared element 320
   - stagger 35 ms over at most six items
   - a critically damped spring (stiffness 420, damping 41)

   These rules change:
   - **"No bounce or elastic easing"** becomes: no overshoot in everyday UI. The light overshoot spring is kept for
     rare moments (M19), and squash and follow-through stay within 4% (M04, M11).
   - **"No scroll-driven effects"** becomes: scroll may drive a header's collapse or progress (O36), and nothing
     decorative.

   Reduced motion keeps a 120 ms fade.
4. **Navigation (NAV, U04–U08).** One destination list (`lib/destinations.ts`) feeds:
   - the rail
   - the phone's five tabs (Home, Notes, Cashflow, Vault, Menu, by role)
   - the full-screen Menu grid of the eight modules
   - the left drawer (Search, Favorites, Recent, Account)
   - the command palette's pages

   Flutter's labels are checked against it. Favorites and recents are per account, in the existing preferences
   JSON, filtered by role when read; Vault items are never recorded. The right panel shows a row's details.
5. **Prototype placeholders.** Pricing, plan comparison, paywall, checkout, subscription management, Google and Apple
   sign-in, and public registration are labelled UI with no gateway, no billing API, no entitlement, no provider and no
   public sign-up endpoint. Nothing is locked, and every feature stays free. The public landing page and email sign-in
   work.
6. **Brand Kit V3.2.** The swirl-S mark and split-X wordmark replace the stag in the app, PWA and Android launcher
   assets. The launcher icons are the kit's own files, byte for byte. Trademark clearance is still pending (the kit's
   README); that blocks the store listing, not the prototype.

## Impact

- **Every screen** changes colour and depth through the tokens; components keep their structure.
- **Flutter** "Standard" maps to Pearl, and its Material You styles stay.
- **Tests:** CI's screenshots change everywhere, and e2e tests that named the old look's labels are updated.
- **Data:** favorites and recents add no table.
- **Cost:** nothing new is paid for. Lottie animations are the app's own files with a pure-Dart and JS runtime (MIT).
- **Rive** waits for the conditions the owner set: licence, security, compatibility, binary size and performance.
