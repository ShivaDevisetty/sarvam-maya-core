// npm run check:account: what an account may change about itself (accountProfile.ts, ADR 0028), and nothing else.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { PROFILE_FIELDS, profilePatch } from "./accountProfile";

const ok = (body: unknown) => { const result = profilePatch(body); assert.equal(result.error, undefined, JSON.stringify(body)); return result as Exclude<typeof result, { error: string }>; };
assert.deepEqual(ok({ name: "  Zoë  Ångström-Łuk  ", nickname: " ", country: " México " }).profile, { name: "Zoë Ångström-Łuk", nickname: null, country: "México" });
assert.deepEqual(ok({ timezone: "America/Toronto", currency: "USD", dateFormat: "YYYY-MM-DD", timeFormat: "12h", theme: "dark", accentColor: "#3566e8" }).profile.accentColor, "#3566E8");
assert.equal(ok({ accentColor: null }).profile.accentColor, null);
assert.deepEqual(ok({ display: { contrast: true, firstDay: 1 } }), { profile: {}, display: { contrast: true, firstDay: 1 } });
assert.deepEqual(ok({}).profile, {});

// Every other column of the account is refused, alone or beside a good field, whatever its value.
const schema = readFileSync(join(__dirname, "../../prisma/schema.prisma"), "utf8");
const user = schema.match(/^model User \{([\s\S]*?)^\}/m)![1];
const columns = [...user.matchAll(/^\s+(\w+)\s+\w/gm)].map((m) => m[1]).filter((name) => !(PROFILE_FIELDS as readonly string[]).includes(name));
assert.ok(columns.length > 30 && ["role", "email", "isActive", "sessionVersion", "passwordHash", "dataOwnerId", "preferences", "id"].every((name) => columns.includes(name)));
for (const name of [...columns, "userId", "__proto__x", "constructor", "toString"]) for (const value of ["ADMIN", true, 1, null, { set: "ADMIN" }]) {
  assert.ok(profilePatch({ name: "Good Name", [name]: value }).error, `${name} refused`);
}
assert.ok(profilePatch(JSON.parse('{"__proto__": {"role": "ADMIN"}}')).error, "__proto__ as its own key");
// Prisma operations and wrong types never pass as values.
for (const field of PROFILE_FIELDS) for (const value of [{ set: "x" }, ["x"], 5, true, undefined, "x".repeat(200)]) assert.ok(profilePatch({ [field]: value }).error, `${field}: ${JSON.stringify(value)}`);
for (const body of [null, [], "x", 5]) assert.ok(profilePatch(body).error);
// The joiners some scripts are written with are part of a name there, and a disguise in a Latin one.
for (const name of ["ರ್‍ಯ Rao", "می‌را"]) assert.equal(ok({ name }).profile.name, name);
for (const name of ["Ad‍min", "‍admin", "Ad‌min"]) assert.ok(profilePatch({ name }).error, JSON.stringify(name));
for (const name of ["", " ", "A", "\u202Eadmin", "Ad\u200Bmin", "Two\nlines", "Nul\u0000l"]) assert.ok(profilePatch({ name }).error, JSON.stringify(name));
for (const timezone of ["Mars/Olympus", "../etc/passwd", "", "UTC; DROP", "a".repeat(80)]) assert.ok(profilePatch({ timezone }).error, timezone);
for (const currency of ["XXX", "inr", ""]) assert.ok(profilePatch({ currency }).error, currency);
for (const accentColor of ["red", "#12", "url(x)", "#12345G"]) assert.ok(profilePatch({ accentColor }).error, accentColor);
for (const display of [{ contrast: "yes" }, { evil: 1 }, { firstDay: 3 }, [], "x", { constructor: 1 }]) assert.ok(profilePatch({ display }).error, JSON.stringify(display));

// The route: the signed-in account's own id, after its role check, and the administrator's routes stay the administrator's.
const route = readFileSync(join(__dirname, "../app/api/account/route.ts"), "utf8");
assert.equal((route.match(/isAuthorizedUser\(/g) ?? []).length, 1, "one guard, in account()");
assert.equal((route.match(/await account\(\)/g) ?? []).length, 2, "both methods ask it");
assert.doesNotMatch(route, /params|searchParams|body\.id|dataOwnerOf|\.\.\.body/, "no id but the session's, and no body spread into a write");
assert.ok(route.indexOf("profilePatch(") < route.indexOf("user.update("));
const settings = readFileSync(join(__dirname, "../app/api/settings/route.ts"), "utf8");
assert.match(settings, /const allowed = isAdmin\(user\.role\);/, "/api/settings stays the administrator's");
// Icon style and colour (ADR 0030): an account may set its own; only the six styles and three modes.
assert.deepEqual(ok({ display: { iconStyle: "broken", iconColor: "adaptive" } }).display, { iconStyle: "broken", iconColor: "adaptive" });
assert.ok(profilePatch({ display: { iconStyle: "neon" } }).error, "an unknown icon style is refused");
assert.ok(profilePatch({ display: { iconColor: "rainbow" } }).error, "an unknown icon colour is refused");
console.log("account: all checks pass");
