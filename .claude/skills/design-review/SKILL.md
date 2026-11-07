---
name: design-review
description: Audit a dashboard page or component against the project's UI design rules (taste dials, tinted neutrals, no nested cards, easing, tokens, render cost). Use after building or changing UI, or when a screen feels generic or off.
---

# Design Review

Review the page or component the user names (or the UI files in `git diff` if none is named). Read-only: report findings and only fix if asked. Design direction lives in the "UI Design Direction" section of `CLAUDE.md` (dials plus the Gooey + Morph + Liquid Glass style); read it first.

## Checklist

**Consistency (highest priority)**
- Uses existing tokens and components (`bg-surface`, `bg-surface-muted`, `rounded-card`, tint variables, `components/ui/*`) instead of one-off hex colors and bespoke card styles.
- Layout matches sibling modules at the current `DESIGN_VARIANCE`; nothing looks like it came from a different app.

**Color and contrast**
- No gray text on colored backgrounds; no pure `#000` / `#fff` / neutral gray where a tinted shade is available.
- Text contrast is readable in both light and dark themes (`[data-theme="dark"]`); check both.
- Status or category isn't conveyed by color alone.

**Structure**
- Cards aren't nested, and not everything is wrapped in a card. Plain grouping, spacing or a divider is often enough.
- Information density is right for `VISUAL_DENSITY`: no giant empty areas, no cramped walls of text. Empty, loading and error states exist.

**Type**
- Clear hierarchy (title, section, body, muted) with a small number of sizes and weights.
- Flag, but don't change, use of default system font stacks. Whether to change the global font is the user's decision.

**Motion**
- Uses `app/src/lib/motion.ts` variants; durations are short; no bounce or elastic easing; respects `prefers-reduced-motion` where practical.
- Intensity fits `MOTION_INTENSITY`.

**Performance (viewing device)**
- Blur and animation run on the viewer's phone or laptop, not the server. No many stacked `backdrop-filter` layers on one screen, huge box-shadows on long lists, or heavy animation on scroll.

**Accessibility**
- Interactive elements are real buttons or links, keyboard reachable, with visible focus and accessible names for icon-only controls.

**Responsive**
- Works at phone width with no horizontal scroll.

## Output

Findings ranked High / Medium / Low, each with `file:line`, what's wrong, and a concrete fix using existing tokens. Say "no issues found" for clean sections. Don't invent findings. If the browser is available, check the rendered page at desktop and phone width before reporting.

## Record

When the review is done, record it (the Stop hook and CI look for this): `node .claude/scripts/review-log.mjs --skill design-review --files <reviewed paths or globs, comma-separated> --findings <count> --worst <none|low|medium|high|critical> --resolved <yes|no>`. After fixing the findings, record again with `--resolved yes`: a record covers only the file content it saw.
