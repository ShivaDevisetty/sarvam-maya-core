# Pearl Aurora: the UX laws check (P07) and the dashboard fixes (P02)

The Design Playbook's chapter 7 names seven laws and ten more rules, and asks for the Home and Settings screens to be
checked against them. Chapter 2 gives seven fixes for a dashboard. This file records each check, what failed and what
changed (5 Dec 2026, feature branch). The ten rules are kept for every future screen in `DESIGN.md` §5.

## The seven laws: Home and Settings

| Law | Home | Settings | Changed |
|---|---|---|---|
| Jakob's law (work like other apps) | Tabs, a ☰ drawer and a Menu grid, as phone apps do | Grouped list of sections, like the phone's own settings | None needed |
| Hick's law (one clear thing to do) | One toolbar action (Customize); widgets open their module | Four groups on the landing, one section open at a time | None needed |
| 60-30-10 | Pearl neutrals and white cards; container tint second; the accent on one tile and the main button | Neutral rows; the accent on switches and the main button | None needed |
| Von Restorff (one thing stands out) | Only "Spent this month" is filled with the accent | Only the primary action in a section | None needed |
| Aesthetic-usability | Cards on the same grid; inner panels now nest their corners | Same row heights and spacing | Inner corners (`rounded-inner`) |
| Peak-end | Reaching a goal ends in a short celebration (M19) | A simulated upgrade ends on "Nothing was charged" | Celebration added (batch 2) |
| Zeigarnik (show progress) | Goals and budgets show bars and "to go" | Not applicable | None needed |

## The ten rules: Home and Settings

| Rule | Result | Changed |
|---|---|---|
| 1. Tap targets at least 44px | **Failed** in places: Home's toolbar (40px), edit bar (36px), "Add" (36px) and "View all" links (32px); Settings' Back (40px), a switch (32px), two Data buttons (40px) and a Cashflow remove (32px) | Toolbar buttons 44px tall; the rest get `hit-44`, a 44px target that keeps their look |
| 2. Text and fields 16px on phones | Passes: fields use `text-base`, `lg:text-sm` | None needed |
| 3. Label close over its field | Passes on Settings forms; Home has no forms | None needed |
| 4. Over 400ms shows progress | Passes: Settings saves say "Saving…" (Cashflow, Preferences, Sidebar, view password); Home saves the layout in the background and reports a failure | None needed |
| 5. No list over about seven without groups | Settings: sections in four groups; Home: widgets are separate cards | None needed |
| 6. Contrast 4.5:1 | Passes: `check:palettes` on every accent and both themes | None needed |
| 7. Related settings together | Passes: one container per section | None needed |
| 8. Most important first or last | Home starts with the month's money; Settings ends with Sign out and the account | None needed |
| 9. The app carries the complexity | Defaults for layout, region and formats; a reset restores Home | None needed |
| 10. Steps show how close to done | The simulated upgrade shows Plan, Review, Done | None needed |

## The dashboard's seven fixes (P02)

| Fix | Home | Changed |
|---|---|---|
| 1. No gradient or glow | Home has none (the aurora wash is behind the page, approved in ADR 0029, and goes on slow devices) | None needed |
| 2. Real icons, no emoji | AppIcon throughout; no emoji | None needed |
| 3. No badges that mean nothing | None (the "Demo data · live" badge appears only in demo mode, which is off) | None needed |
| 4. No cards in cards | Inner panels are flat tinted groups without a shadow | None needed |
| 5. Group related items | Each widget is one module's group | None needed |
| 6. Inner corners follow the outer | Inner panels used 12–16px inside 22px cards | `--radius-inner` (card radius less 12px, 10px) on Home's panels. The strict "outer less padding" gives 2px with Home's 20px padding, which would contradict the approved Pearl look, so it keeps a rounded 10px |
| 7. No looping animation | None on Home (loops on the sign-in page and Trips stop on slow devices, O38) | None needed |

The Flutter Home and Settings use the same structure; their tap targets are covered by the Flutter accessibility tests
(`layout_test.dart`: Android's 48dp tap-target guideline and labelled targets on every Settings page, light and dark).
