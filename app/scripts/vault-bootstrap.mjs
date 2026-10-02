// One-time Vaultwarden setup for the Password Vault (run inside the app container; see VAULT.md).
//
//   step "accounts": invite + register the two admins, create the "Pi-Dashboard" organization (owner: Administrator)
//   step "org":      (after each bw CLI is logged in) add Admin_Backup to the org, create the collections
//   step "samples":  add sample login items with the pd_* custom fields, password history and a backup-codes file
//
// Passwords come from the environment for this run only and are never written anywhere:
//   VW_ADMIN_TOKEN_PLAIN, ADMIN_MP, BACKUP_MP  (and ADMIN_EMAIL / BACKUP_EMAIL, defaults below)
//
// Registration and organization creation need Bitwarden's client-side crypto (the server never sees the master
// password or the keys): PBKDF2-SHA256 master key, HKDF-expanded stretched key, AES-256-CBC + HMAC-SHA256
// "type 2" cipher strings, RSA-2048 key pairs and RSA-OAEP "type 4" shares. Everything after that goes through
// bw serve, which does its own crypto.
import crypto from "node:crypto";

const VW = process.env.VW_INTERNAL_URL || "http://vaultwarden:80";
const ADMIN = { email: process.env.ADMIN_EMAIL || "admin@dashboard.local", name: "Administrator", mp: process.env.ADMIN_MP, serve: process.env.BW_SERVE_ADMIN || "http://127.0.0.1:8087" };
const BACKUP = { email: process.env.BACKUP_EMAIL || "backup_admin@dashboard.local", name: "Admin_Backup", mp: process.env.BACKUP_MP, serve: process.env.BW_SERVE_BACKUP || "http://127.0.0.1:8088" };
const ITERATIONS = 600000;
const COLLECTIONS = ["Personal", "Finance", "Brand", "Dev", "Home"];
const ORG_NAME = "Pi-Dashboard";

// ---------- Bitwarden crypto ----------
const b64 = (b) => Buffer.from(b).toString("base64");
const hkdfExpand = (prk, info) => crypto.createHmac("sha256", prk).update(Buffer.concat([Buffer.from(info), Buffer.from([1])])).digest();
function masterKeys(email, password) {
  const masterKey = crypto.pbkdf2Sync(Buffer.from(password, "utf8"), Buffer.from(email.trim().toLowerCase(), "utf8"), ITERATIONS, 32, "sha256");
  const hash = b64(crypto.pbkdf2Sync(masterKey, Buffer.from(password, "utf8"), 1, 32, "sha256"));
  return { hash, stretched: { enc: hkdfExpand(masterKey, "enc"), mac: hkdfExpand(masterKey, "mac") } };
}
function encType2(data, key) {
  const iv = crypto.randomBytes(16);
  const c = crypto.createCipheriv("aes-256-cbc", key.enc, iv);
  const ct = Buffer.concat([c.update(data), c.final()]);
  const mac = crypto.createHmac("sha256", key.mac).update(Buffer.concat([iv, ct])).digest();
  return `2.${b64(iv)}|${b64(ct)}|${b64(mac)}`;
}
const symKey = (bytes64) => ({ enc: bytes64.subarray(0, 32), mac: bytes64.subarray(32, 64) });
function rsaPair() {
  const { publicKey, privateKey } = crypto.generateKeyPairSync("rsa", { modulusLength: 2048, publicExponent: 0x10001 });
  return { pub: b64(publicKey.export({ type: "spki", format: "der" })), priv: privateKey.export({ type: "pkcs8", format: "der" }) };
}
const shareWith = (data, publicKeyB64) => `4.${b64(crypto.publicEncrypt({ key: crypto.createPublicKey({ key: Buffer.from(publicKeyB64, "base64"), format: "der", type: "spki" }), padding: crypto.constants.RSA_PKCS1_OAEP_PADDING, oaepHash: "sha1" }, data))}`;

// ---------- HTTP ----------
async function call(method, url, { json, form, headers = {} } = {}) {
  const res = await fetch(url, { method, headers: { ...(json ? { "Content-Type": "application/json" } : {}), ...(form ? { "Content-Type": "application/x-www-form-urlencoded" } : {}), ...headers }, body: json ? JSON.stringify(json) : form ? new URLSearchParams(form) : undefined, redirect: "manual" });
  const text = await res.text();
  let body; try { body = JSON.parse(text); } catch { body = text; }
  return { status: res.status, body, headers: res.headers };
}
const must = (r, what) => { if (r.status >= 400) throw new Error(`${what}: ${r.status} ${typeof r.body === "string" ? r.body.slice(0, 200) : JSON.stringify(r.body).slice(0, 300)}`); return r.body; };

async function adminInvite(email) {
  const login = await call("POST", `${VW}/admin`, { form: { token: process.env.VW_ADMIN_TOKEN_PLAIN } });
  const cookie = (login.headers.get("set-cookie") || "").split(";")[0];
  if (!cookie.startsWith("VW_ADMIN=")) throw new Error(`admin login failed (${login.status}); check VW_ADMIN_TOKEN_PLAIN`);
  const r = await call("POST", `${VW}/admin/invite`, { json: { email }, headers: { Cookie: cookie } });
  if (r.status >= 400 && !/already exists/i.test(JSON.stringify(r.body))) must(r, `invite ${email}`);
}

async function register(user) {
  const { hash, stretched } = masterKeys(user.email, user.mp);
  const userKey = crypto.randomBytes(64);
  const rsa = rsaPair();
  const payload = { email: user.email, name: user.name, masterPasswordHash: hash, masterPasswordHint: null, key: encType2(userKey, stretched), kdf: 0, kdfIterations: ITERATIONS, keys: { publicKey: rsa.pub, encryptedPrivateKey: encType2(rsa.priv, symKey(userKey)) } };
  let r = await call("POST", `${VW}/identity/accounts/register`, { json: payload });
  if (r.status === 404 || r.status === 405) r = await call("POST", `${VW}/api/accounts/register`, { json: payload });
  if (r.status >= 400 && /already|registered|exists/i.test(JSON.stringify(r.body))) return console.log(`  ${user.email}: already registered`);
  must(r, `register ${user.email}`);
  console.log(`  ${user.email}: registered`);
}

async function token(user) {
  const { hash } = masterKeys(user.email, user.mp);
  const r = await call("POST", `${VW}/identity/connect/token`, { form: { grant_type: "password", username: user.email, password: hash, scope: "api offline_access", client_id: "web", deviceType: "10", deviceIdentifier: crypto.randomUUID(), deviceName: "pi-dashboard-bootstrap" }, headers: { "Auth-Email": Buffer.from(user.email).toString("base64url") } });
  return must(r, `sign in ${user.email}`).access_token;
}

async function createOrg(user) {
  const access = await token(user);
  const auth = { Authorization: `Bearer ${access}` };
  const orgs = must(await call("GET", `${VW}/api/sync`, { headers: auth }), "sync").profile.organizations;
  if (orgs.some((o) => o.name === ORG_NAME)) return console.log(`  organization "${ORG_NAME}" already exists`);
  const profile = must(await call("GET", `${VW}/api/accounts/profile`, { headers: auth }), "profile");
  const pub = must(await call("GET", `${VW}/api/users/${profile.id}/public-key`, { headers: auth }), "public key").publicKey;
  const orgKey = crypto.randomBytes(64);
  const orgRsa = rsaPair();
  must(await call("POST", `${VW}/api/organizations`, { headers: auth, json: {
    name: ORG_NAME, billingEmail: user.email, planType: 0,
    key: shareWith(orgKey, pub),
    keys: { publicKey: orgRsa.pub, encryptedPrivateKey: encType2(orgRsa.priv, symKey(orgKey)) },
    collectionName: encType2(Buffer.from(COLLECTIONS[0]), symKey(orgKey)),
  } }), "create organization");
  console.log(`  organization "${ORG_NAME}" created with collection "${COLLECTIONS[0]}"`);
}

// ---------- bw serve ----------
async function serve(user, method, path, json) {
  const r = await call(method, `${user.serve}${path}`, { json });
  if (r.status >= 400 || (r.body && r.body.success === false)) throw new Error(`${user.name} ${method} ${path}: ${r.status} ${JSON.stringify(r.body).slice(0, 300)}`);
  return r.body?.data;
}
const unlock = (user) => serve(user, "POST", "/unlock", { password: user.mp });
const lock = (user) => serve(user, "POST", "/lock");
async function orgId(user) {
  await serve(user, "POST", "/sync");
  const list = (await serve(user, "GET", "/list/object/organizations")).data;
  const org = list.find((o) => o.name === ORG_NAME);
  if (!org) throw new Error(`${user.name} is not in "${ORG_NAME}" yet`);
  return org.id;
}

async function stepOrg() {
  await unlock(ADMIN);
  const id = await orgId(ADMIN);
  // Admin_Backup: invite as Owner (mail is off, so an existing user is accepted straight away), then confirm.
  const access = await token(ADMIN);
  const auth = { Authorization: `Bearer ${access}` };
  let members = must(await call("GET", `${VW}/api/organizations/${id}/users`, { headers: auth }), "members").data;
  if (!members.some((m) => m.email === BACKUP.email)) {
    must(await call("POST", `${VW}/api/organizations/${id}/users/invite`, { headers: auth, json: { emails: [BACKUP.email], type: 0, accessAll: true, collections: [], groups: [], permissions: {} } }), "invite Admin_Backup");
    console.log("  Admin_Backup invited to the organization");
  }
  await serve(ADMIN, "POST", "/sync");
  members = (await serve(ADMIN, "GET", `/list/object/org-members?organizationid=${id}`)).data;
  const backup = members.find((m) => m.email === BACKUP.email);
  if (backup && backup.status === 1) { await serve(ADMIN, "POST", `/confirm/org-member/${backup.id}?organizationid=${id}`); console.log("  Admin_Backup confirmed"); }
  else console.log(`  Admin_Backup status: ${backup ? backup.status : "missing"} (0 invited, 1 accepted, 2 confirmed)`);
  // Collections
  const have = (await serve(ADMIN, "GET", `/list/object/org-collections?organizationid=${id}`)).data.map((c) => c.name);
  for (const name of COLLECTIONS.filter((n) => !have.includes(n))) {
    await serve(ADMIN, "POST", `/object/org-collection?organizationid=${id}`, { organizationId: id, name, externalId: null, groups: [], users: [] });
    console.log(`  collection "${name}" created`);
  }
  await serve(ADMIN, "POST", "/sync");
  await lock(ADMIN);
}

const SAMPLES = [
  { collection: "Personal", type: "Mail", name: "Gmail", uri: "https://accounts.google.com", username: "shiva.devisetty@gmail.com", passwords: ["Summer2024!", "Maple-Orbit-Lantern-42", "kV9#rT2!mQ7&xL4p"], twofa: ["Authenticator app", "SMS code"], policy: "180", notes: "Primary mailbox" },
  { collection: "Finance", type: "Bank", name: "HDFC NetBanking", uri: "https://netbanking.hdfcbank.com", username: "shiva.d", passwords: ["Hdfc@2023", "Cobalt-Harbor-Ember-17"], twofa: ["OTP on SMS"], policy: "90", notes: "Savings account" },
  { collection: "Brand", type: "Social", name: "Instagram", uri: "https://www.instagram.com", username: "shiva.creates", passwords: ["Falcon-Meadow-Pixel-58"], twofa: ["Authenticator app"], policy: "180", notes: "Brand account", backupCodes: true },
  { collection: "Dev", type: "Dev", name: "GitHub", uri: "https://github.com/login", username: "ShivaDevisetty", passwords: ["Gh!7wq#Lm2@zP9vR"], twofa: ["Security key", "Authenticator app"], policy: "365", notes: "Code hosting" },
  { collection: "Home", type: "Wi-Fi", name: "Home router", uri: "http://192.168.1.1", username: "admin", passwords: ["admin1234"], twofa: [], policy: "never", notes: "Home router admin page" },
  { collection: "Personal", type: "Social", name: "Facebook", uri: "https://www.facebook.com", username: "shiva.devisetty@gmail.com", passwords: ["Summer2024!"], twofa: [], policy: "180", notes: "Reuses an old password, on purpose: shows the reuse warning" },
];

async function stepSamples() {
  await unlock(ADMIN);
  const id = await orgId(ADMIN);
  const cols = (await serve(ADMIN, "GET", `/list/object/org-collections?organizationid=${id}`)).data;
  const existing = (await serve(ADMIN, "GET", "/list/object/items")).data.map((i) => i.name);
  for (const s of SAMPLES.filter((x) => !existing.includes(x.name))) {
    const fields = [
      { name: "pd_type", value: s.type, type: 0 },
      { name: "pd_twofa_enabled", value: String(s.twofa.length > 0), type: 2 },
      { name: "pd_twofa_types", value: s.twofa.join(", "), type: 0 },
      { name: "pd_change_policy_days", value: s.policy, type: 0 },
    ];
    const item = await serve(ADMIN, "POST", "/object/item", { organizationId: id, collectionIds: [cols.find((c) => c.name === s.collection).id], folderId: null, type: 1, name: s.name, notes: s.notes, favorite: false, fields, reprompt: 0, login: { username: s.username, password: s.passwords[0], uris: [{ match: null, uri: s.uri }], totp: null } });
    // Later passwords: edits, so Vaultwarden keeps the earlier ones in password history.
    let current = item;
    for (const pw of s.passwords.slice(1)) current = await serve(ADMIN, "PUT", `/object/item/${current.id}`, { ...current, login: { ...current.login, password: pw } });
    if (s.backupCodes) {
      const codes = Array.from({ length: 10 }, () => crypto.randomBytes(4).toString("hex").replace(/(.{4})/, "$1-")).join("\n");
      const form = new FormData();
      form.append("file", new Blob([`Instagram backup codes (sample)\n\n${codes}\n`], { type: "text/plain" }), "instagram-backup-codes.txt");
      const r = await fetch(`${ADMIN.serve}/attachment?itemid=${current.id}`, { method: "POST", body: form });
      if (!r.ok) throw new Error(`attachment: ${r.status} ${await r.text()}`);
    }
    console.log(`  ${s.name}: ${s.passwords.length} password(s)${s.backupCodes ? " + backup codes" : ""}`);
  }
  await serve(ADMIN, "POST", "/sync");
  await lock(ADMIN);
}

const step = process.argv[2];
if (step === "accounts") {
  for (const u of [ADMIN, BACKUP]) { if (!u.mp) throw new Error("ADMIN_MP and BACKUP_MP are required"); await adminInvite(u.email); await register(u); }
  await createOrg(ADMIN);
} else if (step === "org") await stepOrg();
else if (step === "samples") await stepSamples();
else console.log("usage: node scripts/vault-bootstrap.mjs accounts|org|samples");
