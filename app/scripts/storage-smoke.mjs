// End-to-end check of Data & Storage against the running stack (npm run check:storage-api).
// Signs in with AUDIT_EMAIL / AUDIT_PASSWORD (app/.env, a dev account). Checks that every route refuses anyone not
// signed in, then runs a real backup and a restore of files + Vault (the Vault is only staged next to its data, and
// files are re-added in place, so this is safe to run). The database restore is not exercised here: it replaces
// the live database (see DATA_STORAGE.md for how it was tested).
import { readFileSync } from "fs";

const env = Object.fromEntries(readFileSync(new URL("../.env", import.meta.url), "utf8").split(/\r?\n/).filter((l) => /^\w+=/.test(l)).map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).replace(/^["']|["']$/g, "")]));
const BASE = process.env.AUDIT_URL || "http://localhost:3000";
const email = process.env.AUDIT_EMAIL || env.AUDIT_EMAIL, password = process.env.AUDIT_PASSWORD || env.AUDIT_PASSWORD;
if (!email || !password) { console.log("skip: set AUDIT_EMAIL / AUDIT_PASSWORD"); process.exit(0); }
try { await fetch(`${BASE}/login`, { signal: AbortSignal.timeout(4000) }); } catch { console.log(`skip: app not reachable at ${BASE}`); process.exit(0); }

let failed = 0;
const check = (name, ok, extra = "") => { console.log(`${ok ? "ok  " : "FAIL"} ${name}${extra ? ` (${extra})` : ""}`); if (!ok) failed++; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const call = async (path, { method, json, cookie } = {}) => {
  const res = await fetch(BASE + path, { method: method ?? (json ? "POST" : "GET"), headers: { ...(cookie ? { Cookie: cookie } : {}), ...(json ? { "Content-Type": "application/json" } : {}) }, body: json ? JSON.stringify(json) : undefined });
  return { status: res.status, body: await res.json().catch(() => null) };
};

// 1. Admins only.
for (const [m, p] of [["GET", "/overview"], ["GET", "/backends"], ["GET", "/settings"], ["PATCH", "/settings"], ["GET", "/backups"], ["POST", "/backups"], ["POST", "/backups/x/restore"], ["GET", "/jobs"], ["GET", "/alerts"], ["POST", "/thumbnails"], ["GET", "/system"], ["GET", "/audit"], ["GET", "/cleanup"], ["POST", "/cleanup"], ["GET", "/trash"], ["POST", "/trash"], ["POST", "/export"], ["POST", "/import"]]) {
  check(`${m} /api/storage${p} refuses without sign-in`, (await call(`/api/storage${p}`, { method: m, json: m === "GET" ? undefined : {} })).status === 401);
}

const csrf = await fetch(`${BASE}/api/auth/csrf`);
const csrfCookie = csrf.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
const { csrfToken } = await csrf.json();
const login = await fetch(`${BASE}/api/auth/callback/credentials`, { method: "POST", redirect: "manual", headers: { "Content-Type": "application/x-www-form-urlencoded", Cookie: csrfCookie }, body: new URLSearchParams({ csrfToken, email, password, json: "true" }) });
const cookie = login.headers.getSetCookie().map((c) => c.split(";")[0]).find((c) => c.includes("session-token"));
if (!cookie) throw new Error("sign-in failed");
const api = (path, opts = {}) => call(`/api/storage${path}`, { ...opts, cookie });
const waitJob = async (id) => { for (let i = 0; i < 300; i++) { await sleep(1000); const j = (await api(`/jobs?id=${id}`)).body.job; if (["done", "failed", "paused"].includes(j.status)) return j; } return null; };

// Resetting the other admin needs your password and their name typed exactly (refusals only: a real reset would
// change that account's password).
const { admins } = (await api("/audit")).body;
const me = admins.find((x) => x.name === "Admin_Backup") ?? admins[1], other = admins.find((x) => x.id !== me.id);
const reset = (body) => call("/api/admins/reset", { json: { targetId: other.id, ...body }, cookie });
check("reset other admin: refuses without sign-in", (await call("/api/admins/reset", { json: { targetId: other.id } })).status === 401);
check("reset other admin: wrong password", (await reset({ password: "wrong", newPassword: "long-enough-1", confirm: other.name })).status === 403);
check("reset other admin: name must be typed", (await reset({ password, newPassword: "long-enough-1", confirm: "nope" })).status === 400);
check("reset other admin: too short", (await reset({ password, newPassword: "short", confirm: other.name })).status === 400);
check("reset: not your own account", (await call("/api/admins/reset", { json: { targetId: me.id, password, newPassword: "long-enough-1", confirm: me.name }, cookie })).status === 400);
check("system readouts", (await api("/system")).body.memory?.total > 0);
check("audit log filters", (await api(`/audit?action=${encodeURIComponent("admin.reset-denied")}`)).body.entries.every((e) => e.action === "admin.reset-denied"));

// 2. Back up now.
const started = await api("/backups", { json: {} });
check("back up now starts a job", started.status === 202, JSON.stringify(started.body));
const backup = await waitJob(started.body.jobId);
check("backup finished", backup?.status === "done", backup?.message);
const runs = (await api("/backups")).body.runs;
const run = runs.find((r) => r.status === "done" && !r.pruned);
check("history shows it with size and who", !!run && run.totalBytes > 0 && run.by !== "Unknown", run && `${run.by}, ${run.totalBytes} bytes`);

// 3. Restore: password re-entry, then a backup first, then the restore.
check("restore refuses a wrong password", (await api(`/backups/${run.id}/restore`, { json: { password: "wrong", parts: ["files"] } })).status === 403);
check("restore needs something to restore", (await api(`/backups/${run.id}/restore`, { json: { password, parts: [] } })).status === 400);
const restore = await api(`/backups/${run.id}/restore`, { json: { password, parts: ["files", "vault"] } });
check("restore starts", restore.status === 202, JSON.stringify(restore.body));
const rj = await waitJob(restore.body.jobId);
check("restore finished", rj?.status === "done", rj?.message);
check("vault staged next to its data, files put back", !!rj?.result?.vault && Array.isArray(rj?.result?.files), JSON.stringify(rj?.result));
const after = (await api("/backups")).body.runs;
check("a backup was taken before restoring", after.some((r) => r.trigger === "pre-restore" && r.status === "done" && new Date(r.startedAt) > new Date(run.startedAt)));

console.log(failed ? `\n${failed} check(s) failed` : "\nall storage API checks passed");
process.exit(failed ? 1 : 0);
