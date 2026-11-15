// npm run check:search — Search everything's parts with no database (lib/searchCore.ts).
import assert from "node:assert/strict";
import { amountOf, grouped, interleave, SEARCH_GROUPS, searchHref, searchText, snippet, SUPPORT_HREF } from "./searchCore";
import { roleCanOpen } from "./admins";

// What was typed: 2 to 60 whole characters, trimmed, single-spaced, no control characters.
assert.equal(searchText(null), null);
assert.equal(searchText(" n "), null);
assert.equal(searchText("  net\u0000flix  "), "net flix");
assert.equal(searchText("sw"), "sw");
assert.equal(Array.from(searchText("🙂".repeat(80))!).length, 60); // whole emoji, never half of one
assert.equal(searchText("🙂"), null);

// A typed amount matches amounts too.
assert.equal(amountOf("499"), 499);
assert.equal(amountOf("1,299.50"), 1299.5);
assert.equal(amountOf("$12"), 12);
assert.equal(amountOf("₹ 250"), 250);
assert.equal(amountOf("netflix"), null);
assert.equal(amountOf("12.345"), null);
assert.equal(amountOf("2024 trip"), null);
assert.equal(amountOf("PS5"), null); // a word ending in a number stays a word
assert.equal(amountOf("B12"), null);
assert.equal(amountOf("Rs. 99"), 99);

// Kinds in one group take turns, so many notes don't hide a matching milestone.
assert.deepEqual(interleave([["n1", "n2", "n3"], ["t1"], ["m1", "m2"]], 5), ["n1", "t1", "m1", "n2", "m2"]);
assert.deepEqual(interleave([[], ["a"]], 3), ["a"]);

// A note's snippet: around the match, one line, markup out.
assert.equal(snippet("# Groceries\n\n**milk** and eggs", "milk"), "Groceries milk and eggs");
const long = `${"intro ".repeat(30)}the passport renewal form ${"outro ".repeat(30)}`;
assert.ok(snippet(long, "passport").includes("passport"));
assert.ok(snippet(long, "passport").startsWith("…") && snippet(long, "passport").length <= 92);

// Where results open: the page, what it needs to show the row, and ?open=.
assert.equal(searchHref.transaction("tx1", new Date("2026-03-09T00:00:00Z"), "USD"), "/budget?tab=transactions&month=2026-03&currency=USD&open=tx1");
assert.equal(searchHref.card("c 1"), "/banking?tab=cards&open=c%201");
assert.equal(searchHref.task("t1", "Bills & rent", false), "/tasks?list=Bills%20%26%20rent&open=t1");
assert.equal(searchHref.task("t1", "Bills", true), "/tasks?view=completed&open=t1");
assert.equal(searchHref.event("e1", new Date("2026-12-01T05:00:00Z")), "/calendar?at=2026-12-01T05%3A00%3A00.000Z&open=e1");
assert.deepEqual("#support=t1".match(SUPPORT_HREF)?.[1], "t1");
assert.equal(SUPPORT_HREF.test(searchHref.ticket("t1")), true);

// Groups: only those with results, in display order.
assert.deepEqual(grouped({ vault: [{ id: "v", title: "Bank", href: "/vault?open=v" }], transactions: [{ id: "t", title: "Swiggy", href: "x" }], notes: [] }).map((g) => g.module), ["transactions", "vault"]);
assert.deepEqual(grouped({}), []);

// A member's search covers only pages a member can open: Budget's groups, not Notes, Contacts, Calendar or Vault.
// Bills: the admin's open on Home, a member's on Budget's Subscriptions or Scheduled tab (ADR 0019).
const memberGroups = SEARCH_GROUPS.filter((g) => roleCanOpen("MEMBER", g.gate)).map((g) => g.module);
assert.deepEqual(memberGroups, ["transactions", "accounts", "bills"]);
assert.equal(roleCanOpen("MEMBER", "/profile/journey"), true);
assert.equal(roleCanOpen("MEMBER", "/banking"), false);

assert.equal(searchHref.budgetTab("scheduled"), "/budget?tab=scheduled");
console.log("search: all checks pass");
