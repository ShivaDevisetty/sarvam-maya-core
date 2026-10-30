// End-to-end check of Data & Storage against the running app (npm run check:storage-api).
// Signs in with AUDIT_EMAIL / AUDIT_PASSWORD (apps/web/.env, a dev account). Checks that every route refuses anyone not
// signed in, the admin-reset refusals, the audit filter, settings validation, and that the daily cron needs its secret.
import { readFileSync } from "fs";

let env = {};
try { env = Object.fromEntries(readFileSync(new URL("../.env", import.meta.url), "utf8").split(/\r?\n/).filter((l) => /^\w+=/.test(l)).map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).replace(/^["']|["']$/g, "")])); } catch { /* no apps/web/.env */ }
const BASE = process.env.AUDIT_URL || "http://localhost:3000";
const email = process.env.AUDIT_EMAIL || env.AUDIT_EMAIL, password = process.env.AUDIT_PASSWORD || env.AUDIT_PASSWORD;
if (!email || !password) { console.log("skip: set AUDIT_EMAIL / AUDIT_PASSWORD"); process.exit(0); }
try { await fetch(`${BASE}/login`, { signal: AbortSignal.timeout(4000) }); } catch { console.log(`skip: app not reachable at ${BASE}`); process.exit(0); }

let failed = 0;
const check = (name, ok, extra = "") => { console.log(`${ok ? "ok  " : "FAIL"} ${name}${extra ? ` (${extra})` : ""}`); if (!ok) failed++; };
const call = async (path, { method, json, cookie, headers } = {}) => {
  const res = await fetch(BASE + path, { method: method ?? (json ? "POST" : "GET"), redirect: "manual", headers: { ...headers, ...(cookie ? { Cookie: cookie } : {}), ...(json ? { "Content-Type": "application/json" } : {}) }, body: json ? JSON.stringify(json) : undefined });
  return { status: res.status, body: await res.json().catch(() => null), headers: res.headers };
};

// 1. Admins only.
for (const [m, p] of [["GET", "/overview"], ["GET", "/settings"], ["PATCH", "/settings"], ["GET", "/drive"], ["GET", "/drive/connect"], ["GET", "/drive/callback"], ["GET", "/audit"], ["GET", "/cleanup"], ["POST", "/cleanup"], ["GET", "/trash"], ["POST", "/trash"], ["GET", "/export"], ["POST", "/import"]]) {
  check(`${m} /api/storage${p} refuses without sign-in`, (await call(`/api/storage${p}`, { method: m, json: m === "GET" ? undefined : {} })).status === 401);
}
for (const p of ["/api/files/uploads", "/api/files/uploads/finish"]) check(`POST ${p} refuses without sign-in`, (await call(p, { json: {} })).status === 401);
check("daily cron refuses without its secret", (await call("/api/cron/daily")).status === 401);
check("daily cron refuses a wrong secret", (await call("/api/cron/daily", { headers: { Authorization: "Bearer wrong" } })).status === 401);

const csrf = await fetch(`${BASE}/api/auth/csrf`);
const csrfCookie = csrf.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
const { csrfToken } = await csrf.json();
const login = await fetch(`${BASE}/api/auth/callback/credentials`, { method: "POST", redirect: "manual", headers: { "Content-Type": "application/x-www-form-urlencoded", Cookie: csrfCookie }, body: new URLSearchParams({ csrfToken, email, password, json: "true" }) });
const cookie = login.headers.getSetCookie().map((c) => c.split(";")[0]).find((c) => c.includes("session-token"));
if (!cookie) throw new Error("sign-in failed");
const api = (path, opts = {}) => call(`/api/storage${path}`, { ...opts, cookie });

// 2. Resetting the other admin needs your password and their name typed exactly (refusals only: a real reset would
// change that account's password).
const { admins } = (await api("/audit")).body;
const me = admins.find((x) => x.name === "Admin_Backup") ?? admins[1], other = admins.find((x) => x.id !== me.id);
const reset = (body) => call("/api/admins/reset", { json: { targetId: other.id, ...body }, cookie });
check("reset other admin: refuses without sign-in", (await call("/api/admins/reset", { json: { targetId: other.id } })).status === 401);
check("reset other admin: wrong password", (await reset({ password: "wrong", newPassword: "long-enough-1", confirm: other.name })).status === 403);
check("reset other admin: name must be typed", (await reset({ password, newPassword: "long-enough-1", confirm: "nope" })).status === 400);
check("reset other admin: too short", (await reset({ password, newPassword: "short", confirm: other.name })).status === 400);
check("reset: not your own account", (await call("/api/admins/reset", { json: { targetId: me.id, password, newPassword: "long-enough-1", confirm: me.name }, cookie })).status === 400);
check("audit log filters", (await api(`/audit?action=${encodeURIComponent("admin.reset-denied")}`)).body.entries.every((e) => e.action === "admin.reset-denied"));

// 3. Settings, Drive status, export.
check("settings never include the Drive credentials", !("driveConfigEnc" in ((await api("/settings")).body?.settings ?? { driveConfigEnc: 1 })));
check("settings refuse a bad value", (await api("/settings", { method: "PATCH", json: { trashDays: 0 } })).status === 400);
const drive = (await api("/drive")).body;
check("drive status answers", typeof drive?.connected === "boolean", JSON.stringify(drive));
const exp = await fetch(`${BASE}/api/storage/export`, { headers: { Cookie: cookie } });
check("export streams a zip", exp.status === 200 && exp.headers.get("content-type") === "application/zip" && (await exp.arrayBuffer()).byteLength > 100);

// 4. Statement import: every row or none, on the signed-in owner's data.
check("import refuses without sign-in", (await call("/api/expenses/batch", { json: { accountId: "x", rows: [] } })).status === 401);
const accounts = (await call("/api/expenses/accounts", { cookie })).body;
const expCategories = (await call("/api/expenses/categories", { cookie })).body;
const accountId = accounts[0]?.id, out = expCategories.find((c) => !c.isIncome)?.id, into = expCategories.find((c) => c.isIncome)?.id;
const day = "2021-03-04", stamp = `Import check ${Date.now()}`;
const importRow = (over = {}) => ({ type: "EXPENSE", description: stamp, amount: 12.5, date: day, categoryId: out, ...over });
const batch = (rows, account = accountId) => call("/api/expenses/batch", { json: { accountId: account, rows }, cookie });
const stored = async () => (await call(`/api/expenses/transactions?month=2021-03&q=${encodeURIComponent(stamp)}`, { cookie })).body.length;
check("import refuses an empty list", (await batch([])).status === 400);
check("import refuses someone else's account", (await batch([importRow()], "nope")).status === 400);
check("import refuses an income row in a spending category", (await batch([importRow({ type: "INCOME" })])).status === 400);
check("a bad row adds nothing", (await batch([importRow(), importRow({ categoryId: "nope" })])).status === 400 && (await stored()) === 0);
const added = await batch([importRow(), importRow({ type: "INCOME", categoryId: into, amount: 99 })]);
check("import adds every row", added.status === 201 && added.body.inserted === 2 && (await stored()) === 2, JSON.stringify(added.body));
const seen = (await call(`/api/expenses/batch?accountId=${accountId}&from=${day}&to=${day}`, { cookie })).body;
check("import lists what's already there for duplicates", seen.filter((row) => row.description === stamp).length === 2);
check("import needs real dates to compare", (await call(`/api/expenses/batch?accountId=${accountId}&from=x&to=y`, { cookie })).status === 400);
const tooMany = Array.from({ length: 2001 }, () => importRow());
check("import refuses more rows than the limit", (await batch(tooMany)).status === 400);

console.log(failed ? `\n${failed} check(s) failed` : "\nall storage API checks passed");
process.exit(failed ? 1 : 0);
