// npm run check:shortcuts: favorites and recents keep pages only, never records, and never a page the account's role
// can't open (ADR 0029, T07, T08, T33).
import assert from "node:assert/strict";
import { cleanRoute, MAX_FAVORITES, MAX_RECENTS, toShortcuts, withFavorite, withOrder, withRecent } from "./shortcuts";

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
// Only a destination's own route: a sub-path or an id-like value can carry a record.
assert.equal(cleanRoute("/notes/clabc123"), null, "a note by path");
assert.equal(cleanRoute("/vault/clabc123"), null, "a Vault item by path");
assert.equal(cleanRoute("/notes?view=clabc123"), null, "an id in a view");
assert.equal(cleanRoute("/budget?tab=goals&view=list"), null, "two keys");
assert.equal(cleanRoute("/settings/users"), null);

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

// The Vault is never a recent, even as a page; it may be a favorite (the admin's own shortcut to the page).
assert.deepEqual(withRecent({ favorites: [], recents: [] }, { route: "/vault", label: "Vault" }, "ADMIN").recents, []);
assert.equal(toShortcuts({ favorites: [{ route: "/vault", label: "Vault" }] }, "ADMIN").favorites.length, 1);
// One star tap adds first or removes; a full list is refused, never a silent drop of the oldest.
const twelve = { favorites: distinct.slice(0, 12), recents: [] };
assert.equal(withFavorite(twelve, { route: "/settings", label: "Settings" }, true, "ADMIN"), "full");
const off = withFavorite(twelve, distinct[0], false, "ADMIN");
assert.ok(off !== "full" && off.favorites.length === 11);
const again = withFavorite({ favorites: [], recents: [] }, { route: "/budget", label: "Cashflow" }, true, "MEMBER");
assert.ok(again !== "full" && again.favorites[0].route === "/budget");

// withOrder (O27): a reorder never adds or drops a favorite; one starred elsewhere meanwhile stays, first.
{
  const A = { route: "/notes", label: "Notes" }, B = { route: "/tasks", label: "To-Do" }, C = { route: "/calendar", label: "Calendar" };
  const stored = { favorites: [C, A, B], recents: [] };
  assert.deepEqual(withOrder(stored, ["/tasks", "/notes"], "ADMIN").favorites.map((f) => f.route), ["/calendar", "/tasks", "/notes"], "C, starred on another device, stays");
  assert.deepEqual(withOrder({ favorites: [A, B], recents: [] }, ["/tasks", "/notes", "/vault", "/gone"], "ADMIN").favorites.map((f) => f.route), ["/tasks", "/notes"], "unknown routes are ignored");
  assert.deepEqual(withOrder({ favorites: [A, B], recents: [] }, "nonsense", "ADMIN").favorites.map((f) => f.route), ["/notes", "/tasks"], "a bad order changes nothing");
  assert.deepEqual(withOrder({ favorites: [A, { route: "/vault", label: "x" }], recents: [] }, ["/vault", "/notes"], "MEMBER").favorites.map((f) => f.route).includes("/vault"), false, "role filtering still applies");
}
console.log("shortcuts: pages only, never records; role-filtered on read; capped and deduplicated");
