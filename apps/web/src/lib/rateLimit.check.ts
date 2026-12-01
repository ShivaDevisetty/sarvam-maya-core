// npm run check:ratelimit: the per-account limits on search and logo lookups (rateLimitCore.ts, security finding 17).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { limitKey, overLimit, RATE_LIMITS, RATE_WINDOW_MS, refusal, type LimitKind } from "./rateLimitCore";

for (const kind of Object.keys(RATE_LIMITS) as LimitKind[]) {
  const { burst, day } = RATE_LIMITS[kind];
  assert.equal(overLimit(kind, burst - 1, burst - 1), false);
  assert.equal(overLimit(kind, burst, burst), true, `${kind}: the burst limit`);
  assert.equal(overLimit(kind, 0, day - 1), false);
  assert.equal(overLimit(kind, 0, day), true, `${kind}: the daily limit`);
  assert.equal(refusal(kind, day - 1).retryAfter, 300);
  assert.equal(refusal(kind, day).retryAfter, 86_400);
  assert.match(refusal(kind, day).error, /tomorrow/);
}

// Ordinary use never gets there. Both apps ask once typing has stopped for 200 ms, so the worst typist pauses after every
// letter: six 30-letter searches inside one window, or a transaction form filled in with a 30-letter merchant as often.
assert.equal(RATE_WINDOW_MS, 5 * 60_000);
for (const kind of ["search", "logoSearch"] as const) assert.equal(overLimit(kind, 6 * 30, 6 * 30), false, `${kind}: slow typing`);
// A long list whose every row is a different brand, none of them in the browser's 30-day cache yet, opened twice.
assert.equal(overLimit("logo", 2 * 100, 2 * 100), false, "logos: a full page of brands");
// One account can't use up Logo.dev's free 500,000 a month. A suggestion asks its search at most twice.
assert.ok((RATE_LIMITS.logo.day + 2 * RATE_LIMITS.logoSearch.day) * 31 < 500_000 / 2);

// The counter is the sign-in one's table, keyed by the email typed there in lower case: no typed email can equal a key.
const key = limitKey("search", "cm123");
assert.notEqual(key, key.toLowerCase(), "a key no sign-in attempt can write to");
assert.notEqual(limitKey("search", "a"), limitKey("search", "b"));
assert.notEqual(limitKey("search", "a"), limitKey("logo", "a"));

// The own-password dialogs count in the same table (finding 27).
assert.match(readFileSync(join(__dirname, "storage/guard.ts"), "utf8"), /`CONFIRM:\$\{userId\}`/);

// Each route asks, for the signed-in account and after its sign-in check, and before any outside request or search query.
for (const [route, kind, before] of [["search", "search", "dataOwnerOf(user.id)"], ["logos", "logo", "fetchLogo(first"], ["logos/search", "logoSearch", "fromLogoDev(q"]] as const) {
  const code = readFileSync(join(__dirname, `../app/api/${route}/route.ts`), "utf8");
  const at = code.indexOf(`limited("${kind}", user.id)`);
  assert.ok(at > code.indexOf("status: 401"), `${route}: limited, after the sign-in check`);
  assert.ok(at < code.indexOf(before), `${route}: limited before ${before}`);
}
console.log("ratelimit: all checks pass");
