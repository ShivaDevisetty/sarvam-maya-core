// The error log keeps no amounts, secrets or personal data (lib/errorLog.ts). Run: npm run check:errorlog
import assert from "node:assert/strict";
import { entryFromReport, entryFromServerError, ipHashOf, platformOf, scrubMessage, scrubRoute, topFrame } from "./errorLog";

// Amounts, emails, quoted text, tokens and long ids never survive.
assert.equal(scrubMessage("Amount 12.34 rejected for priya@example.com"), "Amount #.# rejected for [email]");
assert.equal(scrubMessage(`Cannot read "Ravi's card" of undefined`), `Cannot read "…" of undefined`);
assert.equal(scrubMessage("token eyJhbGciOiJIUzI1NiJ9abcdefghijklmnop expired"), "token [token] expired");
assert.equal(scrubMessage("GET https://example.com/a/b?amount=500&email=x failed"), "GET https://example.com/a/b failed");
// Prisma puts its arguments, amounts included, after the first line.
assert.equal(scrubMessage("Invalid `prisma.transaction.create()` invocation:\n{ amount: 1234.5, notes: \"rent\" }"), "Invalid `…` invocation:");
assert.equal(scrubMessage("word ".repeat(100)).length, 300);
assert.equal(scrubMessage(null), "");

// Paths keep their shape, not their ids or queries.
assert.equal(scrubRoute("/vault/clx9k2b0q0000abcdefghij?tab=1"), "/vault/:id");
assert.equal(scrubRoute("/expenses?month=2026-11"), "/expenses");
assert.equal(scrubRoute("/api/files/42/thumb"), "/api/files/:id/thumb");
assert.equal(scrubRoute("https://evil.example/x"), null);

assert.equal(topFrame("TypeError: x\n    at f (https://site.app/_next/static/chunks/app/page-0a1b2c3d4e5f.js?v=1:12:345)"), "/_next/static/chunks/app/page-#.js:12");
assert.equal(topFrame("no frames here"), null);

assert.equal(platformOf("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1", true), "iPhone Safari (installed)");
assert.equal(platformOf("Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36"), "Android Chrome");

assert.equal(ipHashOf("203.0.113.9", "secret"), ipHashOf("203.0.113.9", "secret"));
assert.notEqual(ipHashOf("203.0.113.9", "secret"), ipHashOf("203.0.113.10", "secret"));
assert.equal(ipHashOf(null, "secret"), null);

// A browser's report: checked, reduced, and for members without a message.
const report = { kind: "window", name: "TypeError", message: "Cannot read 500 of user ravi@example.com", stack: "at f (/x.js:3:4)", route: "/expenses?id=9", release: "abc1234" };
const admin = entryFromReport(report, { role: "ADMIN", userAgent: "Windows NT 10.0 Chrome/131.0" });
assert.ok(typeof admin !== "string");
assert.equal(admin.message, "Cannot read # of user [email]");
assert.equal(admin.route, "/expenses");
assert.equal(admin.platform, "Windows Chrome");
const member = entryFromReport(report, { role: "MEMBER", userAgent: null });
assert.ok(typeof member !== "string");
assert.equal(member.message, "");
assert.notEqual(member.fingerprint, admin.fingerprint);
assert.equal(entryFromReport({ ...report, kind: "route" }, { role: null, userAgent: null }), "Unknown kind"); // server kinds can't be claimed
assert.equal(entryFromReport("nope", { role: null, userAgent: null }), "Expected a JSON object");
assert.equal((entryFromReport({ ...report, name: "<script>" }, { role: null, userAgent: null }) as { name: string }).name, "script");

// The same error twice is one group.
const a = entryFromServerError({ name: "Error", message: "boom 1" }, "/api/notes/abc123def456ghi?x=1", "route", "abc1234");
const b = entryFromServerError({ name: "Error", message: "boom 2" }, "/api/notes/zzz999yyy888xxx", "route", "abc1234");
assert.equal(a.fingerprint, b.fingerprint);
assert.equal(a.route, "/api/notes/:id");
assert.equal(entryFromServerError({ message: "x" }, "/", "weird", null).kind, "render");

console.log("errorlog: all checks pass");
