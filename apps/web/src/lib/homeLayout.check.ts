// npm run check:homelayout — Home's widget layout (lib/homeLayout.ts).
import assert from "node:assert/strict";
import { DEFAULT_HOME, defaultHome, HOME_WIDGETS, moveWidget, widgetAllowed, placeNear, resizeWidget, showWidget, sizeLabel, toHomeLayout } from "./homeLayout";

// The default: every widget once, the old Home's cards and the new ones shown, the rest hidden.
assert.equal(DEFAULT_HOME.length, HOME_WIDGETS.length);
assert.equal(new Set(DEFAULT_HOME.map((x) => x.id)).size, HOME_WIDGETS.length);
assert.deepEqual(DEFAULT_HOME.filter((x) => x.visible).map((x) => x.id), ["networth", "kpis", "chart", "budget", "recent", "upcoming", "tasks", "today", "fitness"]);

// Saved layouts are cleaned.
assert.equal(toHomeLayout(null, "ADMIN"), null);
assert.equal(toHomeLayout({}, "ADMIN"), null);
assert.equal(toHomeLayout([], "ADMIN"), null);
const saved = toHomeLayout({ widgets: [{ id: "recent", w: 3, h: 1, visible: true }, { id: "nope", w: 1, h: 1 }, { id: "recent", w: 1, h: 1 }, { id: "chart", w: 9, h: 9, visible: false }, "x"] }, "ADMIN")!;
assert.deepEqual(saved.slice(0, 2), [{ id: "recent", w: 3, h: 1, visible: true }, { id: "chart", w: 1, h: 1, visible: false }]); // odd size → 1×1
assert.equal(saved.length, HOME_WIDGETS.length); // the others appended…
assert.ok(saved.slice(2).every((x) => !x.visible)); // …hidden

// Moving up and down skips hidden cards; moving before another; sizes only from the presets.
const shownIds = (l: typeof DEFAULT_HOME) => l.filter((x) => x.visible).map((x) => x.id);
assert.deepEqual(shownIds(moveWidget(DEFAULT_HOME, "kpis", -1)).slice(0, 2), ["kpis", "networth"]);
assert.equal(moveWidget(DEFAULT_HOME, "networth", -1), DEFAULT_HOME); // already first
assert.deepEqual(shownIds(moveWidget(DEFAULT_HOME, "fitness", 1)), shownIds(DEFAULT_HOME)); // already last shown
assert.deepEqual(shownIds(placeNear(DEFAULT_HOME, "recent", "networth")).slice(0, 2), ["recent", "networth"]);
assert.deepEqual(shownIds(placeNear(DEFAULT_HOME, "networth", "fitness", true)).at(-1), "networth"); // a card can go last
assert.equal(placeNear(DEFAULT_HOME, "networth", "kpis"), DEFAULT_HOME); // already just before it: the same list
assert.equal(placeNear(DEFAULT_HOME, "kpis", "networth", true), DEFAULT_HOME);
assert.equal(resizeWidget(DEFAULT_HOME, "kpis", 3, 1).find((x) => x.id === "kpis")!.w, 3);
assert.equal(resizeWidget(DEFAULT_HOME, "kpis", 3, 2), DEFAULT_HOME); // 3×2 isn't a preset
assert.equal(sizeLabel(3, 1), "Full width");

// Hiding and adding back: an added card goes to the end of the shown ones.
const hidden = showWidget(DEFAULT_HOME, "tasks", false);
assert.equal(shownIds(hidden).includes("tasks"), false);
const added = showWidget(hidden, "notes", true);
assert.equal(shownIds(added).at(-1), "notes");

// A member's Home: only the widgets their data allows (Spending, Fitness, Journey), whatever is sent.
const member = defaultHome("MEMBER");
assert.deepEqual(member.filter((x) => x.visible).map((x) => x.id), ["kpis", "chart", "budget", "recent"]);
assert.equal(widgetAllowed("MEMBER", "kpis"), true); // the four figures read Spending, which members have (their fourth is the budget, not tasks)
assert.ok(member.every((x) => widgetAllowed("MEMBER", x.id)));
assert.equal(widgetAllowed("MEMBER", "networth"), false);
assert.equal(widgetAllowed("ADMIN", "networth"), true);
const sent = toHomeLayout({ widgets: [{ id: "networth", w: 1, h: 2 }, { id: "fitness", w: 1, h: 1, visible: true }] }, "MEMBER")!;
assert.equal(sent[0].id, "fitness");
assert.ok(!sent.some((x) => x.id === "networth" || x.id === "notes"));
assert.equal(sent.length, member.length);
assert.equal(toHomeLayout({ widgets: [{ id: "notes", w: 1, h: 1 }] }, "MEMBER"), null); // nothing a member may have

console.log("homelayout: all checks pass");
