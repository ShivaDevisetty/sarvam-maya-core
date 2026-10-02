// End-to-end check of the Password Vault API against the running stack (npm run check:vault-api).
// Needs: the app on AUDIT_URL (default http://localhost:3000), AUDIT_EMAIL / AUDIT_PASSWORD (app/.env), and the
// Vaultwarden master password as VAULT_MASTER (Administrator's: the one vault both admins open) and the signed-in
// admin's view password as VAULT_VIEW (set if missing).
// It changes the Gmail sample's password and checks it out/in, so run it on sample data only.
import { readFileSync } from "fs";

const env = Object.fromEntries(readFileSync(new URL("../.env", import.meta.url), "utf8").split(/\r?\n/).filter((l) => /^\w+=/.test(l)).map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).replace(/^["']|["']$/g, "")]));
const BASE = process.env.AUDIT_URL || "http://localhost:3000";
const email = process.env.AUDIT_EMAIL || env.AUDIT_EMAIL, password = process.env.AUDIT_PASSWORD || env.AUDIT_PASSWORD;
const MASTER = process.env.VAULT_MASTER, VIEW = process.env.VAULT_VIEW;
if (!email || !password || !MASTER || !VIEW) { console.log("skip: set AUDIT_EMAIL/AUDIT_PASSWORD, VAULT_MASTER and VAULT_VIEW"); process.exit(0); }

const csrf = await fetch(`${BASE}/api/auth/csrf`);
const csrfCookie = csrf.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
const { csrfToken } = await csrf.json();
const login = await fetch(`${BASE}/api/auth/callback/credentials`, { method: "POST", redirect: "manual", headers: { "Content-Type": "application/x-www-form-urlencoded", Cookie: csrfCookie }, body: new URLSearchParams({ csrfToken, email, password, json: "true" }) });
const cookie = login.headers.getSetCookie().map((c) => c.split(";")[0]).find((c) => c.includes("session-token"));
if (!cookie) throw new Error("sign-in failed");

let failed = 0;
const api = async (method, path, body) => {
  const res = await fetch(`${BASE}/api/vault${path}`, { method, headers: { Cookie: cookie, ...(body ? { "Content-Type": "application/json" } : {}) }, body: body ? JSON.stringify(body) : undefined });
  const type = res.headers.get("content-type") ?? "";
  return { status: res.status, body: type.includes("json") ? await res.json() : await res.text() };
};
const check = (name, ok, extra = "") => { console.log(`${ok ? "ok  " : "FAIL"} ${name}${extra ? ` (${extra})` : ""}`); if (!ok) failed++; };
const REASON = "To log in to the portal (read only)", OTHER = "Other: provide justification";

await api("POST", "/lock");
const st = await api("GET", "/status");
check("status: connected and locked", st.body.connected && st.body.status === "locked", JSON.stringify(st.body));
check("list refused while locked", (await api("GET", "/accounts")).status === 423);
check("wrong master password refused", (await api("POST", "/unlock", { masterPassword: "not-it" })).status === 403);
check("unlock", (await api("POST", "/unlock", { masterPassword: MASTER })).status === 200);

const vp = await api("GET", "/view-password");
if (!vp.body.set) check("set view password", (await api("PUT", "/view-password", { next: VIEW })).status === 200);

const list = await api("GET", "/accounts");
check("list accounts", list.status === 200 && list.body.accounts.length >= 6, `${list.body.accounts?.length} accounts`);
check("no secrets in the list", !JSON.stringify(list.body).match(/Summer2024|admin1234|kV9#/));
const gmail = list.body.accounts.find((a) => a.name === "Gmail"), router = list.body.accounts.find((a) => a.name === "Home router");
check("risk computed", router?.risk?.level === "High", JSON.stringify(router?.risk));
const search = await api("GET", "/accounts?q=" + encodeURIComponent("google personal"));
check("search: every word must match", search.body.accounts.length === 1 && search.body.accounts[0].name === "Gmail");
const fin = list.body.collections.find((c) => c.name === "Finance");
check("collection filter", (await api("GET", `/accounts?collection=${fin.id}`)).body.accounts.every((a) => a.collection === "Finance"));

const details = await api("GET", `/accounts/${gmail.id}`);
check("details", details.status === 200 && details.body.versions[0].version === "current", `${details.body.versions?.length} versions`);
check("no secrets in details", !JSON.stringify(details.body).match(/Summer2024|Maple-Orbit|kV9#/));

check("reveal needs a reason", (await api("POST", `/accounts/${gmail.id}/reveal`, { viewPassword: VIEW })).status === 400);
check("Other needs a note", (await api("POST", `/accounts/${gmail.id}/reveal`, { reason: OTHER, viewPassword: VIEW })).status === 400);
const wrong = await api("POST", `/accounts/${gmail.id}/reveal`, { reason: REASON, viewPassword: "wrong-view" });
check("wrong view password refused", wrong.status === 403, wrong.body.error);
const shown = await api("POST", `/accounts/${gmail.id}/reveal`, { reason: REASON, viewPassword: VIEW, mode: "show" });
check("show password", shown.status === 200 && typeof shown.body.password === "string");
const old = await api("POST", `/accounts/${gmail.id}/reveal`, { reason: OTHER, note: "smoke test", viewPassword: VIEW, mode: "copy", version: "0" });
check("copy an old version", old.status === 200 && old.body.password !== shown.body.password);

const gen = await api("GET", "/generate");
check("3 suggestions", gen.body.suggestions?.length === 3 && gen.body.suggestions[2].password.split("-").length >= 3, gen.body.suggestions?.map((s) => s.kind).join(", "));
const weak = await api("POST", "/password-strength", { password: "password1" });
check("weak password scored High", weak.body.risk === "High", weak.body.label);
const reuse = await api("POST", "/password-strength", { password: "admin1234" });
check("reused password detected", reuse.body.reused === true);
check("change to a weak password refused", (await api("POST", `/accounts/${gmail.id}/change`, { reason: REASON, viewPassword: VIEW, password: "admin1234" })).status === 400);
const changed = await api("POST", `/accounts/${gmail.id}/change`, { reason: "To change the password", viewPassword: VIEW, password: gen.body.suggestions[0].password });
check("change password", changed.status === 200, changed.body.error);
const after = await api("GET", `/accounts/${gmail.id}`);
check("old password moved to history", after.body.account.historyCount >= details.body.account.historyCount, `${details.body.account.historyCount} -> ${after.body.account.historyCount}`);
check("changed-by recorded", !!after.body.changedBy, after.body.changedBy);

check("verify", (await api("POST", `/accounts/${gmail.id}/verify`)).status === 200);
check("check-out", (await api("POST", `/accounts/${gmail.id}/checkout`, { reason: "To update account details" })).status === 200);
check("double check-out refused", (await api("POST", `/accounts/${gmail.id}/checkout`, { reason: "To update account details" })).status === 409);
check("check-in", (await api("POST", `/accounts/${gmail.id}/checkin`)).status === 200);

const insta = list.body.accounts.find((a) => a.attachments.length);
const file = await api("POST", `/accounts/${insta.id}/attachment/open`, { attachmentId: insta.attachments[0].id, reason: "To recover the account", viewPassword: VIEW });
check("open backup-codes file", file.status === 200 && typeof file.body === "string" && file.body.length > 0, file.status === 200 ? `${file.body.length} bytes` : JSON.stringify(file.body));

const activities = (await api("GET", `/accounts/${gmail.id}`)).body.activities.map((a) => a.action);
check("activities logged", ["show", "copy-version", "change", "verify", "checkout", "checkin"].every((a) => activities.includes(a)), activities.slice(0, 8).join(", "));
check("lock", (await api("POST", "/lock")).status === 200 && (await api("GET", "/status")).body.status === "locked");

console.log(failed ? `\n${failed} check(s) failed` : "\nall vault API checks passed");
process.exit(failed ? 1 : 0);
