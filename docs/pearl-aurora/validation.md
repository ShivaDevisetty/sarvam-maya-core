# Pearl Aurora: the three tests and visual regression (P08, O09)

The Design Playbook's chapter 8 asks for three tests before shipping. Run on 5 Dec 2026 against Web stages
[47555476392](https://github.com/ShivaDevisetty/sarvam-maya-core/actions/runs/47555476392) (`512856c`), on CI's seeded
data.

## The squint test (done)

`node scripts/squint.mjs <screens folder>` blurs the CI screenshots so only the hierarchy is left.

| Screen | What still stands out | Result |
|---|---|---|
| Home, laptop | The greeting, the accent "Spent this month" tile and its figure, the Add transaction button; the rail and tables recede | Passes. Four accent elements show (the active navigation pill, the top bar's +, Add transaction, the spent tile); two are navigation chrome, so the content keeps one emphasis. Watch it if another accent block is added |
| Home, phone | The name, the spent tile, Add transaction, then the chart | Passes |
| Cashflow, laptop | The tinted budget bands first, then the title; the main button was a dark ink block | Fixed: Add transaction is now the accent pill every other page uses (it was `bg-fg`, 40px). The budget bands stay the loudest thing, which is right: they're the content |
| Settings › Membership, laptop | The title, the current-plan block, the accent "See the upgrade" button | Passes |

## The delete test (done)

Each element on Home and Settings asked: if it went, would the page still say the same?

| Element | Outcome |
|---|---|
| Home's laptop subtitle "Your money, plans and health at a glance" | Deleted: the greeting already says what the page is; only the date stays |
| Each widget's link to its module ("Wealth", "All", "See all") | Kept: the only way from the card to its module (the card titles aren't links) |
| The edit-mode hint ("Drag a card by its handle…") | Kept: shown only while customising, and it explains the handles |
| Settings' group headings | Kept: they make the four groups (Miller's law, P07) |
| Membership's "Example price, not a real offer" | Kept: a placeholder must say it is one |

## The five-second test (needs people)

It needs someone who has never seen the app, which CI and an assistant can't be. It isn't marked passed.

How to run it: show the landing page (`/`), then Home on a phone, each for five seconds, to three people who haven't
seen the app. Then ask: what is this for, and what would you press first? It passes when at least two of the three say
"personal money and plans" (or close) and point at "Request an invite" (landing) or Add transaction (Home). Write the
answers here with the date; if it fails, the headline loses its jargon and the main button moves next to it.

## Visual regression (O09)

`e2e/visual.spec.ts` compares five screens that don't depend on the date (landing, sign-in, Settings › Membership,
Settings › Planned Features, the phone's Menu grid) at a laptop and a phone width, pixel by pixel with a 1% tolerance,
against baselines in `e2e/visual-baseline/`. They come from CI's own Chromium on Linux (a laptop's fonts would differ). A
missing baseline is written by the run and uploaded with the test report; it's then committed. An intended change is
accepted the same way: download the run's picture and replace the baseline in the same commit.

## Core Web Vitals in CI (T24, partly)

`e2e/vitals.spec.ts` measures Largest Contentful Paint, Cumulative Layout Shift and blocking time on Home, Cashflow,
Notes and Settings, on a laptop and on a phone with the CPU slowed 4x, against CI's production build. It fails over
0.1 CLS or 4 s LCP. Lab numbers from a CI runner, not field data and not Lighthouse (see `device-validation.md`, T24).

Before and after the layout-shift fixes, from CI's production build (Largest Contentful Paint, Cumulative Layout Shift):

| Page | Laptop before | Laptop after | Phone (4x slower CPU) before | Phone after |
|---|---|---|---|---|
| Home (`/dashboard`) | 780 ms, 0.081 | 776 ms, 0.022 | 1544 ms, 0.001 | 1452 ms, 0.001 |
| Cashflow (`/budget`) | 560 ms, 0.110 | 516 ms, 0.000 | 1356 ms, 0.227 | 1348 ms, 0.000 |
| Notes | 688 ms, 0.059 | 668 ms, 0.028 | 1184 ms, 0.000 | 1416 ms, 0.000 |
| Settings | 812 ms, 0.059 | 756 ms, 0.000 | 1020 ms, 0.000 | 964 ms, 0.000 |

Before: Web stages [47558278650](https://github.com/ShivaDevisetty/sarvam-maya-core/actions/runs/47558278650) (`2a8b841`). After: [47582771982](https://github.com/ShivaDevisetty/sarvam-maya-core/actions/runs/47582771982) (`c3c756b`). The test named the elements that moved, which found three causes: the laptop top bar was inserted after the page drew (76px, every page); Cashflow swapped its content for "Loading..." on every refresh; and Cashflow Home's six lists landed one by one, pushing the tiles below the screen. LCP varies run to run by a few hundred milliseconds on CI's shared runners; every value stayed under 2.5 s.

## Accessibility (axe, every page)

On the release candidate, axe's WCAG 2.0 and 2.1 A and AA rules find no violations on any of the 17 pages
([47587720804](https://github.com/ShivaDevisetty/sarvam-maya-core/actions/runs/47587720804), `9221c80`). The live code had
26 contrast failures, a link told apart by colour alone and many controls whose accessible name didn't hold their visible
words. All are gone on this branch; the last ones were fixed at the elements axe named (`9221c80`). A screen-reader pass
by a person is still to do (T22).
