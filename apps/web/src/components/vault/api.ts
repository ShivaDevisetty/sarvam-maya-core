import {
  changeMasterPassword, createKeyring, fromB64, fromMasterPassword, fromPin, getVaultKey, isPin, masterPasswordProblem, open, openEntry,
  pinKek, randomBytes, seal, sealEntry, setVaultKey, toB64, unlockWithPassword, unlockWithRecovery, type KeyRecord, type Sealed,
} from "@/lib/vault/crypto";
import { hostOf, type Account, type DecryptedSecret } from "@/lib/vault/model";
import { payloadForSealing, sameSecret } from "@/lib/vault/move";
import { passwordRisk, policyDays } from "@/lib/vault/risk";

export type Row = Account & {
  risk: { level: "High" | "Medium" | "Low"; reasons: string[]; strength: string } | null;
  due: boolean;
};
export type Collection = { id: string; name: string };
export type Activity = { id: string; at: string; by: string; action: string; reason: string | null; note: string | null };
export type Details = {
  account: Row;
  changedBy: string | null;
  lastAccess: { at: string; by: string; action: string } | null;
  activities: Activity[];
  versions: { version: string; label: string; setAt: string; by: string | null }[];
};

export class Locked extends Error {}

const DAY = 86_400_000;

function isDue(updatedAtIso: string, policy: string | null | undefined): boolean {
  if (!policy || policy === "never" || !/^\d+$/.test(policy)) return false;
  const days = Number(policy);
  return Date.now() - Date.parse(updatedAtIso) > days * DAY;
}

type RawVaultItem = {
  id: string;
  category: string;
  collection?: string | null;
  title?: string;
  username?: string | null;
  notes?: string | null;
  uri?: string | null;
  favorite?: boolean;
  risk?: Row["risk"];
  format?: number;
  ciphertext?: string;
  iv?: string;
  createdAt: string;
  updatedAt: string;
};

// A format-2 entry (ADR 0014) is opened here with the vault key; its risk is worked out here too, while it's open.
async function parseDecryptedRow(key: Uint8Array | null, item: RawVaultItem): Promise<Row> {
  let sec: DecryptedSecret = { username: item.username || "", notes: item.notes || null, uri: item.uri || null };
  const name = item.title || "";
  let risk = item.risk ?? null;
  if (item.format === 2 && item.ciphertext && item.iv) {
    sec = key ? await openEntry<DecryptedSecret>(key, { ciphertext: item.ciphertext, iv: item.iv }).catch(() => ({})) : {};
    risk = sec.password
      ? (passwordRisk(sec.password, item.updatedAt, { twofaEnabled: sec.twofaEnabled, policyDays: policyDays(sec.policy) }) as Row["risk"])
      : null;
  }

  const accName = name || sec.username || item.category || "Account";
  const uri = sec.uri || null;
  return {
    id: item.id,
    name: accName,
    username: sec.username || item.username || "",
    uri,
    host: hostOf(uri),
    notes: sec.notes || item.notes || null,
    type: item.category || "Other",
    collectionId: item.collection || null,
    collection: item.collection ? item.collection.charAt(0).toUpperCase() + item.collection.slice(1) : (item.category || "Logins"),
    twofaEnabled: !!sec.twofaEnabled,
    twofaTypes: sec.twofaTypes || [],
    policy: sec.policy || "never",
    lastChanged: item.updatedAt,
    created: item.createdAt,
    historyCount: sec.passwordHistory?.length || 0,
    attachments: sec.attachments || [],
    risk,
    due: isDue(item.updatedAt, sec.policy),
  };
}

export async function vaultApi<T = Record<string, unknown>>(
  path: string,
  init: { method?: string; body?: unknown } = {}
): Promise<T> {
  const method = init.method ?? (init.body !== undefined ? "POST" : "GET");

  // Intercept /lock to drop the vault key from memory
  if (path === "/lock" && method === "POST") {
    setVaultKey(null);
    const res = await fetch("/api/vault/lock", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(init.body || {}) });
    return (await res.json().catch(() => ({}))) as T;
  }

  // Intercept /accounts (GET) to decrypt ciphertext rows in memory
  if (path.startsWith("/accounts") && method === "GET" && !path.includes("/accounts/")) {
    const res = await fetch(`/api/vault${path}`, { method: "GET", cache: "no-store" });
    const data = await res.json().catch(() => ({}));
    if (res.status === 423) throw new Locked(data.error || "Vault is locked");
    if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);

    const key = getVaultKey();
    const rawItems = (data.items || []) as RawVaultItem[];
    const rows = await Promise.all(rawItems.map((i) => parseDecryptedRow(key, i)));
    return {
      accounts: rows,
      collections: data.collections || [],
      total: rows.length,
    } as unknown as T;
  }

  // Intercept /accounts (POST) to save via native Prisma Vault store
  if (path === "/accounts" && method === "POST") {
    let payload: Record<string, unknown> = {};
    if (init.body instanceof FormData) {
      const fd = init.body;
      const twofaTypes = fd.getAll("twofaTypes").map(String);
      const obj: Record<string, unknown> = {};
      fd.forEach((val, k) => { if (k !== "twofaTypes" && typeof val === "string") obj[k] = val; });
      obj.twofaTypes = twofaTypes;
      obj.twofaEnabled = obj.twofaEnabled === true || obj.twofaEnabled === "true";
      payload = obj;
    } else if (typeof init.body === "object" && init.body !== null) {
      payload = init.body as Record<string, unknown>;
    }

    const secret = {
      password: payload.password ? String(payload.password) : "",
      notes: payload.notes ? String(payload.notes) : "",
      uri: payload.uri ? String(payload.uri) : "",
    };
    const key = getVaultKey();
    const wireBody = {
      title: String(payload.name || payload.title || "Account"),
      username: payload.username ? String(payload.username) : null,
      category: String(payload.type || payload.category || "Logins"),
      favorite: !!payload.favorite,
      // With the vault key (always, once it's set up) the secret is sealed here and the server gets only that.
      ...(key ? { sealed: await sealEntry(key, { ...secret, passwordHistory: [] }) } : secret),
    };

    const res = await fetch("/api/vault/accounts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(wireBody),
      cache: "no-store",
    });
    const data = await res.json().catch(() => ({}));
    if (res.status === 423) throw new Locked(data.error || "Vault is locked");
    if (!res.ok) throw new Error(data.error || "Failed to create account");
    return data as T;
  }

  // Intercept /accounts/:id (GET) to retrieve details
  const matchDetails = /^\/accounts\/([^/?]+)$/.exec(path);
  if (matchDetails && method === "GET") {
    const id = decodeURIComponent(matchDetails[1]);
    const res = await fetch(`/api/vault/accounts/${encodeURIComponent(id)}`, { method: "GET", cache: "no-store" });
    const data = await res.json().catch(() => ({}));
    if (res.status === 423) throw new Locked(data.error || "Vault is locked");
    if (!res.ok) throw new Error(data.error || "Account not found");

    const key = getVaultKey();
    const row = await parseDecryptedRow(key, data.item);
    return {
      account: row,
      changedBy: data.changedBy,
      lastAccess: data.lastAccess,
      activities: data.activities || [],
      versions: data.versions || [],
    } as unknown as T;
  }

  // Intercept /accounts/:id (PUT) to update via native store
  if (matchDetails && method === "PUT") {
    const payload = (init.body || {}) as Record<string, unknown>;
    const secret = {
      password: payload.password !== undefined ? payload.password : undefined,
      notes: payload.notes !== undefined ? payload.notes : undefined,
      uri: payload.uri !== undefined ? payload.uri : undefined,
    };
    // A format-2 entry: open it, apply the changes, and seal it again here.
    const stored = await sealedEntry(matchDetails[1]);
    const changes = Object.fromEntries(Object.entries(secret).filter(([, v]) => v !== undefined));
    const wireBody = {
      title: payload.name || payload.title,
      username: payload.username !== undefined ? payload.username : undefined,
      category: payload.type || payload.category,
      favorite: payload.favorite,
      ...(stored ? { sealed: await sealEntry(stored.key, { ...stored.secret, ...changes }) } : secret),
    };

    const res = await fetch(`/api/vault${path}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(wireBody),
      cache: "no-store",
    });
    const data = await res.json().catch(() => ({}));
    if (res.status === 423) throw new Locked(data.error || "Vault is locked");
    if (!res.ok) throw new Error(data.error || "Failed to update account");
    return data as T;
  }

  // Intercept /accounts/:id/reveal (POST)
  const matchReveal = /^\/accounts\/([^/?]+)\/reveal$/.exec(path);
  if (matchReveal && method === "POST") {
    const res = await fetch(`/api/vault${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(init.body || {}),
      cache: "no-store",
    });
    const data = await res.json().catch(() => ({}));
    if (res.status === 423) throw new Locked(data.error || "Vault is locked");
    if (!res.ok) throw new Error(data.error || "Failed to reveal secret");

    if (data.format !== 2) {
      return { password: data.password || "" } as unknown as T;
    }

    const key = getVaultKey();
    if (!key) throw new Locked("Vault is locked");
    const sec = await openEntry<DecryptedSecret>(key, { ciphertext: data.ciphertext, iv: data.iv });
    // Version n is the n-th password before the current one; the history is newest first.
    const ver = data.version === "current" || !data.version ? null : Number(data.version);
    const pw = ver !== null ? sec.passwordHistory?.[ver - 1]?.password : sec.password;
    return { password: pw || "" } as unknown as T;
  }

  // Intercept /accounts/:id/change (POST)
  const matchChange = /^\/accounts\/([^/?]+)\/change$/.exec(path);
  if (matchChange && method === "POST") {
    const reqBody = (init.body || {}) as { password?: string; reason?: string; note?: string; viewPassword?: string };
    // A format-2 entry: the new password is sealed here, and the old one goes to the top of its history (20 kept).
    const stored = await sealedEntry(matchChange[1]);
    const wire = stored
      ? {
          reason: reqBody.reason,
          note: reqBody.note,
          viewPassword: reqBody.viewPassword,
          sealed: await sealEntry(stored.key, {
            ...stored.secret,
            password: reqBody.password ?? "",
            passwordHistory: [
              ...(stored.secret.password ? [{ password: stored.secret.password, lastUsedDate: new Date().toISOString() }] : []),
              ...(stored.secret.passwordHistory ?? []),
            ].slice(0, 20),
          }),
        }
      : reqBody;
    const res = await fetch(`/api/vault${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(wire),
      cache: "no-store",
    });
    const data = await res.json().catch(() => ({}));
    if (res.status === 423) throw new Locked(data.error || "Vault is locked");
    if (!res.ok) throw new Error(data.error || "Failed to change password");
    return data as T;
  }

  // Default passthrough for any other endpoints
  const isForm = init.body instanceof FormData;
  const res = await fetch(`/api/vault${path}`, {
    method,
    headers: init.body !== undefined && !isForm ? { "Content-Type": "application/json" } : undefined,
    body: init.body === undefined ? undefined : isForm ? (init.body as FormData) : JSON.stringify(init.body),
    cache: "no-store",
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 423) throw new Locked(data.error || "Vault is locked");
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data as T;
}

// The stored secret of a format-2 entry, opened, with the key that opens it; null for a server-sealed entry.
async function sealedEntry(encodedId: string): Promise<{ key: Uint8Array; secret: DecryptedSecret } | null> {
  const res = await fetch(`/api/vault/accounts/${encodedId}`, { cache: "no-store" });
  const data = await res.json().catch(() => ({}));
  if (res.status === 423) throw new Locked(data.error || "Vault is locked");
  if (!res.ok) throw new Error(data.error || "Account not found");
  if (data.item?.format !== 2) return null;
  const key = getVaultKey();
  if (!key) throw new Locked("Vault is locked");
  return { key, secret: await openEntry<DecryptedSecret>(key, { ciphertext: data.item.ciphertext, iv: data.item.iv }) };
}

// ---- The master password, recovery key and passkeys (ADR 0014). The password never leaves this browser: the server
// gets an unlock proof derived from it, and sealed values it can't open.

type KeyInfo = { setUp: false; legacy: boolean } | { setUp: true; record: KeyRecord };
async function call<T>(path: string, method: string, body?: unknown): Promise<T> {
  const res = await fetch(`/api/vault${path}`, {
    method,
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: "no-store",
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 423) throw new Locked(data.error || "Vault is locked");
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data as T;
}
export const keyInfo = () => call<KeyInfo>("/key", "GET");
export { masterPasswordProblem };

// Opens the vault with the master password. Returns "setup" when it has to be set up first (an older master password
// opened it, or none exists yet).
export async function unlockVault(password: string): Promise<"open" | "setup"> {
  const info = await keyInfo();
  if (!info.setUp) {
    if (info.legacy) await call("/unlock", "POST", { masterPassword: password });
    return "setup";
  }
  // The proof goes to the server first, so wrong tries are counted there; then the vault key opens here.
  const { kek, auth } = await fromMasterPassword(password, info.record.salt, info.record.iterations);
  await call("/unlock", "POST", { auth });
  setVaultKey(await open(kek, { ciphertext: info.record.wrappedKey, iv: info.record.wrappedKeyIv }));
  return "open";
}

// Sets up the vault key with a new master password; returns the recovery key, to be shown once. If the answer is lost
// after the server saved it, a retry finds the same sealed key there and still shows this recovery key.
let pendingSetup: { password: string; ring: Awaited<ReturnType<typeof createKeyring>> } | null = null;
export async function setUpVault(password: string): Promise<string> {
  const ring = pendingSetup?.password === password ? pendingSetup.ring : await createKeyring(password);
  pendingSetup = { password, ring };
  try {
    await call("/key", "POST", { record: ring.record, auth: ring.auth });
  } catch (e) {
    const info = await keyInfo().catch(() => null);
    if (!(info?.setUp && info.record.wrappedKey === ring.record.wrappedKey)) throw e;
  }
  pendingSetup = null;
  setVaultKey(ring.vaultKey);
  return ring.recoveryKey;
}

async function sendNewPassword(vaultKey: Uint8Array, currentAuth: string, next: string, via: "password" | "recovery") {
  const { auth: newAuth, part } = await changeMasterPassword(vaultKey, next);
  await call("/key", "PUT", { auth: currentAuth, newAuth, part, via });
  forgetPinHere(); // the server deleted every device PIN with the old proof
  setVaultKey(vaultKey);
}

// A new master password, proving the current one.
export async function changeVaultPassword(current: string, next: string) {
  const info = await keyInfo();
  if (!info.setUp) throw new Error("Set a master password first.");
  const opened = await unlockWithPassword(info.record, current).catch(() => null);
  if (!opened) throw new Error("Wrong master password.");
  await sendNewPassword(opened.vaultKey, opened.auth, next, "password");
}

// A forgotten master password: the recovery key opens the vault key and gives the proof to replace it.
export async function recoverVault(recoveryKey: string, next: string) {
  const info = await keyInfo();
  if (!info.setUp) throw new Error("This vault has no recovery key yet.");
  const opened = await unlockWithRecovery(info.record, recoveryKey).catch((e: unknown) => {
    throw new Error(e instanceof Error && /recovery key/.test(e.message) ? e.message : "That recovery key doesn't open this vault.");
  });
  await sendNewPassword(opened.vaultKey, opened.auth, next, "recovery");
}

// What a passkey keeps on this device (sealed with its PRF key, lib/webauthnVault.ts): the vault key and the proof.
export async function deviceSecret(password: string): Promise<string> {
  const info = await keyInfo();
  if (!info.setUp) throw new Error("Set a master password first.");
  const opened = await unlockWithPassword(info.record, password).catch(() => null);
  if (!opened) throw new Error("Wrong master password.");
  return JSON.stringify({ vk: toB64(opened.vaultKey), auth: opened.auth });
}

// Opens the vault with what a passkey released; false when it's from before ADR 0014 (enrol the passkey again).
export async function unlockWithDeviceSecret(secret: string): Promise<boolean> {
  let parsed: { vk?: string; auth?: string };
  try {
    parsed = JSON.parse(secret);
  } catch {
    return false;
  }
  if (!parsed.vk || !parsed.auth) return false;
  await call("/unlock", "POST", { auth: parsed.auth });
  setVaultKey(fromB64(parsed.vk));
  return true;
}

// ---- The vault PIN on this device (ADR 0025) ----
// This browser keeps { deviceId, salt, sealed }: the salt makes the PIN's proof, and `sealed` is the device secret
// (the vault key and the unlock proof) sealed with the PIN key and the server's share together.
const PIN_STORE = "sx-vault-pin";
type StoredPin = { deviceId: string; salt: string; sealed: Sealed };
export class PinGone extends Error {}
export class VaultRefused extends Error {} // the PIN was right, but the vault itself didn't open (e.g. locked for a while)
function readPin(): StoredPin | null {
  try {
    const v = JSON.parse(localStorage.getItem(PIN_STORE) ?? "null") as StoredPin | null;
    return v && typeof v.deviceId === "string" && typeof v.salt === "string" && v.sealed?.ciphertext ? v : null;
  } catch { return null; }
}
export const hasDevicePin = () => readPin() !== null;
const forgetPinHere = () => { try { localStorage.removeItem(PIN_STORE); } catch { /* nothing kept */ } };
function deviceLabel() {
  const ua = typeof navigator === "undefined" ? "" : navigator.userAgent;
  const browser = /Edg\//.test(ua) ? "Edge" : /Firefox\//.test(ua) ? "Firefox" : /Chrome\//.test(ua) ? "Chrome" : /Safari\//.test(ua) ? "Safari" : "Browser";
  const os = /iPhone|iPad/.test(ua) ? "iPhone" : /Android/.test(ua) ? "Android" : /Windows/.test(ua) ? "Windows" : /Mac OS X/.test(ua) ? "Mac" : "this device";
  return `${browser} on ${os}`;
}

// Sets this device's PIN, proving the master password (the device secret holds its unlock proof).
export async function setDevicePin(masterPassword: string, pin: string) {
  if (!isPin(pin)) throw new Error("The PIN is 4 digits.");
  const secret = await deviceSecret(masterPassword);
  const salt = toB64(randomBytes(16));
  const { pinKey, proof } = await fromPin(pin, salt);
  const old = readPin();
  const { deviceId, share } = await call<{ deviceId: string; share: string }>("/pin", "POST", { proof, label: deviceLabel() });
  const sealed = await seal(await pinKek(pinKey, fromB64(share)), new TextEncoder().encode(secret));
  try { localStorage.setItem(PIN_STORE, JSON.stringify({ deviceId, salt, sealed } satisfies StoredPin)); }
  catch { await call("/pin", "DELETE", { deviceId }).catch(() => undefined); throw new Error("This browser can't keep the PIN (site storage is blocked)."); }
  if (old) await call("/pin", "DELETE", { deviceId: old.deviceId }).catch(() => undefined); // the one it replaces
}

// Opens the vault with this device's PIN. A wrong PIN throws with the tries left; PinGone when the PIN no longer works
// here (too many wrong ones, the master password changed, or it was removed), and it's forgotten on this device too.
export async function unlockWithPin(pin: string) {
  const stored = readPin();
  if (!stored) throw new PinGone("There's no PIN on this device.");
  const { pinKey, proof } = await fromPin(pin, stored.salt);
  const res = await fetch("/api/vault/pin/unlock", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ deviceId: stored.deviceId, proof }), cache: "no-store" });
  const body = (await res.json().catch(() => ({}))) as { share?: string; error?: string };
  if (res.status === 410) { forgetPinHere(); throw new PinGone(body.error || "This device's PIN was removed."); }
  if (!res.ok || !body.share) throw new Error(body.error || `Couldn't check the PIN (${res.status})`);
  const secret = new TextDecoder().decode(await open(await pinKek(pinKey, fromB64(body.share)), stored.sealed));
  let opened: boolean;
  try { opened = await unlockWithDeviceSecret(secret); }
  catch (e) { throw new VaultRefused(e instanceof Error ? e.message : "The vault didn't open. Try again."); }
  if (!opened) { forgetPinHere(); throw new PinGone("Set the PIN again with your master password."); }
}

// Removes this device's PIN, here and on the server.
export async function removeDevicePin() {
  const stored = readPin();
  forgetPinHere();
  if (stored) await call("/pin", "DELETE", { deviceId: stored.deviceId }).catch(() => undefined);
}

// Vault release 2a (ADR 0014): moves the entries still sealed on the server to this browser's vault key. Each pass asks
// the server for the next batch (opened with the master password's proof), seals them here and sends them back; the
// server swaps an entry only if nobody changed it meanwhile. Afterwards every moved entry is fetched again and opened
// here to check it holds the same secret. Safe to run again: it picks up whatever is still on the server's key.
export type MoveResult = { moved: number; skipped: number; unreadable: number; failed: string[] };
export async function moveToBrowserKey(password: string, onProgress: (moved: number) => void): Promise<MoveResult> {
  const info = await keyInfo();
  if (!info.setUp) throw new Error("Set up your master password first.");
  const { auth } = await fromMasterPassword(password, info.record.salt, info.record.iterations);
  const key = getVaultKey();
  if (!key) throw new Locked("Vault is locked");

  const sent = new Map<string, Record<string, unknown>>();
  let after: string | null = null;
  let skipped = 0;
  let unreadable = 0;
  for (;;) {
    type Batch = { items: { id: string; updatedAt: string; payload: Record<string, unknown> }[]; unreadable: string[]; last: string | null; done: boolean };
    const batch: Batch = await call<Batch>("/move", "POST", { auth, after });
    unreadable += batch.unreadable.length;
    if (batch.items.length) {
      const items = await Promise.all(batch.items.map(async ({ id, updatedAt, payload }) => {
        const secret = payloadForSealing(payload);
        const sealed = await sealEntry(key, secret);
        // Checked here before the server's copy is replaced: what was sealed opens to the same secret.
        if (!sameSecret(secret, await openEntry<Record<string, unknown>>(key, sealed))) throw new Error("An entry didn't seal correctly; nothing in this batch was sent.");
        sent.set(id, secret);
        return { id, updatedAt, sealed };
      }));
      const r = await call<{ moved: string[]; skipped: string[] }>("/move", "PUT", { auth, items });
      r.skipped.forEach((id) => sent.delete(id));
      skipped += r.skipped.length;
      onProgress(sent.size);
    }
    if (batch.done || !batch.last) break;
    after = batch.last;
  }

  // The check: every moved entry, as the server now holds it, opens here to the secret it had before.
  const res = await fetch("/api/vault/accounts", { cache: "no-store" });
  const data = await res.json().catch(() => ({}));
  if (res.status === 423) throw new Locked(data.error || "Vault is locked");
  if (!res.ok) throw new Error(data.error || "The move finished but the check couldn't load the vault. Reload the page.");
  const stored = new Map(((data.items || []) as RawVaultItem[]).map((i) => [i.id, i]));
  const failed: string[] = [];
  for (const [id, before] of sent) {
    const row = stored.get(id);
    const opened = row?.format === 2 && row.ciphertext && row.iv
      ? await openEntry<Record<string, unknown>>(key, { ciphertext: row.ciphertext, iv: row.iv }).catch(() => null)
      : null;
    if (!opened || !sameSecret(before, opened)) failed.push(row?.title || id);
  }
  return { moved: sent.size, skipped, unreadable, failed };
}

// Opens format-2 entries in a list (the backup export) so they can go into an encrypted backup.
export async function openSealedItems<T extends { sealed?: Sealed }>(items: T[]): Promise<Omit<T, "sealed">[]> {
  const key = getVaultKey();
  return Promise.all(
    items.map(async ({ sealed, ...rest }) => {
      if (!sealed) return rest;
      if (!key) throw new Locked("Vault is locked");
      return { ...rest, ...(await openEntry<DecryptedSecret>(key, sealed)) };
    })
  );
}

export const ACTION_LABELS: Record<string, string> = {
  "pin.set": "Set a PIN on a device",
  "pin.unlock": "Opened with a device PIN",
  "pin.wrong": "Wrong PIN",
  "pin.removed": "Removed a device PIN",
  show: "Showed the password",
  copy: "Copied the password",
  change: "Changed the password",
  create: "Added the account",
  edit: "Edited the details",
  verify: "Verified the password",
  checkout: "Checked out",
  checkin: "Checked in",
  "force-checkin": "Forced a check-in",
  "open-file": "Opened the backup codes",
  "show-version": "Showed an old version",
  "copy-version": "Copied an old version",
  "failed-view-password": "Wrong view password",
  "backup-export": "Exported an encrypted backup",
  "monthly-export": "Made the monthly export",
  "export-reminder-snoozed": "Hid this month's export reminder",
  "move-read": "Opened entries to move them to the browser key",
  move: "Moved entries to the browser key",
};

export const POLICY_LABEL: Record<string, string> = { "90": "90 days", "180": "180 days", "365": "365 days", never: "Never" };
export const shortDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
export const shortTime = (iso: string) =>
  new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
export const daysSince = (iso: string) =>
  Math.max(0, Math.floor((Date.now() - Date.parse(iso)) / 86_400_000));
export function ago(iso: string) {
  const mins = Math.round((Date.now() - Date.parse(iso)) / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  if (mins < 24 * 60) return `${Math.round(mins / 60)} h ago`;
  return shortDate(iso);
}
