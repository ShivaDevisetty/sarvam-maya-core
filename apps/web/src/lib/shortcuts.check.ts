// npm run check:shortcuts: favorites and recents keep pages only, never records, and never a page the account's role
// can't open (ADR 0029, T07, T08, T33).
import assert from "node:assert/strict";
import { cleanRoute, MAX_FAVORITES, MAX_RECENTS, toShortcuts, withRecent } from "./shortcuts";

// Pages, with a tab, section or view.
assert.equal(cleanRoute("/budget"), "/budget");
assert.equal(cleanRoute("/budget?tab=goals"), "/budget?tab=goals");
assert.equal(cleanRoute("/settings?section=region"), "/settings?section=region");
assert.equal(cleanRoute("/profile/journey"), "/profile/journey");
// Never a record, an outside address or an unknown page.
assert.equal(cleanRoute("/vault?item=abc123"), null, "a Vault item");
assert.equal(cleanRoute("/notes?open=abc"), null, "a note");
assert.equal(cleanRoute("/budget?tab=transactions&open=tx1"), null, "a transaction");
assert.equal(cleanRoute("https://evil.example"), null);
assert.equal(cleanRoute("//evil.example/x"), null);
assert.equal(cleanRoute("/budget#x"), null);
assert.equal(cleanRoute("/api/vault"), null, "an API route");
assert.equal(cleanRoute("/nowhere"), null);
assert.equal(cleanRoute("/budget?tab=<script>"), null);

// A member's lists keep only what a member can open, whatever was saved (a role change, a tampered body).
const saved = { favorites: [{ route: "/vault", label: "Vault" }, { route: "/fitness", label: "Fitness" }, { route: "/notes", label: "Notes" }], recents: [{ route: "/budget?tab=goals", label: "Goals" }, { route: "/settings", label: "Settings" }] };
const member = toShortcuts(saved, "MEMBER");
assert.deepEqual(member.favorites.map((s) => s.route), ["/fitness"]);
assert.deepEqual(member.recents.map((s) => s.route), ["/budget?tab=goals"]);
const admin = toShortcuts(saved, "ADMIN");
assert.equal(admin.favorites.length, 3);

// Bad shapes are dropped, duplicates kept once, lists capped.
assert.deepEqual(toShortcuts(null, "ADMIN"), { favorites: [], recents: [] });
assert.deepEqual(toShortcuts({ favorites: "x", recents: [1, null, { route: "/budget" }] }, "ADMIN"), { favorites: [], recents: [] });
const many = Array.from({ length: 30 }, () => ({ route: "/budget", label: "Cashflow" }));
assert.equal(toShortcuts({ favorites: many }, "ADMIN").favorites.length, 1);
const distinct = ["/dashboard", "/notes", "/budget", "/vault", "/tasks", "/calendar", "/fitness", "/profile/journey", "/banking", "/trips", "/files", "/identity", "/settings"].map((route) => ({ route, label: route }));
assert.equal(toShortcuts({ favorites: distinct, recents: distinct }, "ADMIN").favorites.length, MAX_FAVORITES);
assert.equal(toShortcuts({ favorites: distinct, recents: distinct }, "ADMIN").recents.length, MAX_RECENTS);
// Labels are plain, trimmed and short.
assert.equal(toShortcuts({ favorites: [{ route: "/budget", label: `  ${"x".repeat(90)}  ` }] }, "ADMIN").favorites[0].label.length, 60);

// A page opened again moves to the front, once.
const next = withRecent({ favorites: [], recents: [{ route: "/notes", label: "Notes" }, { route: "/budget", label: "Cashflow" }] }, { route: "/budget", label: "Cashflow" }, "ADMIN");
assert.deepEqual(next.recents.map((r) => r.route), ["/budget", "/notes"]);
// A member's recent of an admin page is never kept.
assert.deepEqual(withRecent({ favorites: [], recents: [] }, { route: "/vault", label: "Vault" }, "MEMBER").recents, []);

console.log("shortcuts: pages only, never records; role-filtered on read; capped and deduplicated");
