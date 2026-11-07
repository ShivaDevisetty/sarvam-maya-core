// Checks for the editable sidebar layout. Run: npm run check:sidebar
import assert from "node:assert/strict";
import { NAV } from "./nav-config";
import { DEFAULT_LAYOUT, MAX_LABEL, MAX_SECTIONS, navFromLayout, toNavLayout } from "./navLayout";

const linkIds = NAV.filter((n) => !n.heading).map((n) => n.id);
const allItems = (layout: { sections: { items: string[] }[] }) => layout.sections.flatMap((s) => s.items);

// The default layout is the app's own order, and draws the same list as nav-config.
assert.deepEqual(allItems(DEFAULT_LAYOUT), linkIds);
assert.deepEqual(navFromLayout(null).map((n) => (n.heading ? `#${n.label}` : n.id)), NAV.map((n) => (n.heading ? `#${n.label}` : n.id)));

// Not a layout.
assert.equal(toNavLayout(null), null);
assert.equal(toNavLayout({}), null);
assert.equal(toNavLayout({ sections: [] }), null);
assert.equal(toNavLayout("x"), null);

// A module added after a layout was saved (My Journey) lands after its neighbour (Fitness), wherever that is.
const before = { sections: DEFAULT_LAYOUT.sections.map((s) => ({ label: s.label || "Top", items: s.items.filter((id) => id !== "journey") })) };
const plan = toNavLayout(before)!.sections.find((s) => s.label === "Plan")!.items;
assert.deepEqual(plan.slice(plan.indexOf("fitness"), plan.indexOf("fitness") + 2), ["fitness", "journey"]);
const moved = toNavLayout({ sections: [{ label: "", items: ["dashboard"] }, { label: "Mine", items: ["notes", "fitness", "tasks"] }] })!;
assert.deepEqual(moved.sections[1].items.slice(0, 4), ["notes", "fitness", "journey", "tasks"], "it follows Fitness into a renamed group");

// Unknown ids dropped, duplicates keep their first place, a missing module with no neighbour joins the last section.
const layout = toNavLayout({ sections: [{ label: "ignored", items: ["budget", "nope", "budget"] }, { label: "  Money   stuff ", items: ["expenses", 5] }] })!;
assert.equal(layout.sections[0].label, "");
assert.equal(layout.sections[1].label, "Money stuff");
assert.deepEqual(layout.sections[0].items, ["budget", "banking"], "Net Worth follows Budget, its neighbour");
assert.equal(layout.sections[1].items[0], "expenses");
assert.deepEqual([...allItems(layout)].sort(), [...linkIds].sort());

// Limits on sections and labels.
const many = toNavLayout({ sections: Array.from({ length: 20 }, (_, i) => ({ label: "x".repeat(50), items: [linkIds[i]].filter(Boolean) })) })!;
assert.equal(many.sections.length, MAX_SECTIONS);
assert.ok(many.sections.every((s, i) => i === 0 || s.label.length === MAX_LABEL));
assert.deepEqual([...allItems(many)].sort(), [...linkIds].sort());

// Empty sections draw no heading; labelled ones draw theirs before their modules.
const nodes = navFromLayout({ sections: [{ label: "", items: ["dashboard"] }, { label: "Empty", items: [] }, { label: "Rest", items: linkIds.filter((id) => id !== "dashboard") }] });
assert.deepEqual(nodes.filter((n) => n.heading).map((n) => n.label), ["Rest"]);
assert.equal(nodes[0].id, "dashboard");

console.log("navLayout: all checks passed");
