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

// Unknown ids dropped, duplicates keep their first place, missing modules join the last section.
const layout = toNavLayout({ sections: [{ label: "ignored", items: ["budget", "nope", "budget"] }, { label: "  Money   stuff ", items: ["expenses", 5] }] })!;
assert.equal(layout.sections[0].label, "");
assert.equal(layout.sections[1].label, "Money stuff");
assert.deepEqual(layout.sections[0].items, ["budget"]);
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
