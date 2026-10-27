import {
  clearMasterKey,
  decryptData,
  deriveMasterKey,
  getMasterKey,
  setMasterKey,
} from "@/lib/vault/crypto";
import { hostOf, type Account, type DecryptedSecret } from "@/lib/vault/model";
import { accountRisk, policyDays, scorePassword } from "@/lib/vault/risk";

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

function computeRowRisk(sec: DecryptedSecret, updatedAtIso: string) {
  const pw = sec.password || "";
  const str = scorePassword(pw);
  const ageDays = Math.max(0, Math.floor((Date.now() - Date.parse(updatedAtIso)) / DAY));
  const pol = policyDays(sec.policy);
  const r = accountRisk({
    strength: str,
    reused: false,
    twofaEnabled: !!sec.twofaEnabled,
    ageDays,
    policyDays: pol,
  });
  return { ...r, strength: str.label };
}

type RawVaultItem = {
  id: string;
  category: string;
  collection?: string | null;
  title?: string;
  username?: string | null;
  password?: string;
  notes?: string | null;
  uri?: string | null;
  favorite?: boolean;
  titleEnc?: string;
  titleIv?: string;
  secretEnc?: string;
  secretIv?: string;
  createdAt: string;
  updatedAt: string;
};

async function parseDecryptedRow(key: CryptoKey | null, item: RawVaultItem): Promise<Row> {
  let sec: DecryptedSecret = {};
  let name = item.title || "";

  if (item.title !== undefined) {
    name = item.title;
    sec = {
      username: item.username || "",
      password: item.password || "",
      notes: item.notes || null,
      uri: item.uri || null,
    };
  } else if (key && item.secretEnc && item.secretIv) {
    try {
      sec = await decryptData<DecryptedSecret>(key, item.secretEnc, item.secretIv);
      if (item.titleEnc && item.titleIv) {
        name = await decryptData<string>(key, item.titleEnc, item.titleIv);
      }
    } catch {
      sec = {};
    }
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
    risk: computeRowRisk(sec, item.updatedAt),
    due: isDue(item.updatedAt, sec.policy),
  };
}

export async function vaultApi<T = Record<string, unknown>>(
  path: string,
  init: { method?: string; body?: unknown } = {}
): Promise<T> {
  const method = init.method ?? (init.body !== undefined ? "POST" : "GET");

  // Intercept /unlock to derive & store client-side WebCrypto master key
  if (path === "/unlock" && method === "POST") {
    const body = init.body as { masterPassword?: string };
    const masterPassword = body?.masterPassword || "";
    if (!masterPassword) throw new Error("Enter your master password");
    const key = await deriveMasterKey(masterPassword);
    const res = await fetch("/api/vault/unlock", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ masterPassword }),
      cache: "no-store",
    });
    const data = await res.json().catch(() => ({}));
    if (res.status === 423) throw new Locked(data.error || "Vault is locked");
    if (!res.ok) {
      clearMasterKey();
      throw new Error(data.error || `Unlock failed (${res.status})`);
    }
    setMasterKey(key);
    return data as T;
  }

  // Intercept /lock to clear client-side key
  if (path === "/lock" && method === "POST") {
    clearMasterKey();
    const res = await fetch("/api/vault/lock", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(init.body || {}) });
    return (await res.json().catch(() => ({}))) as T;
  }

  // Intercept /accounts (GET) to decrypt ciphertext rows in memory
  if (path.startsWith("/accounts") && method === "GET" && !path.includes("/accounts/")) {
    const res = await fetch(`/api/vault${path}`, { method: "GET", cache: "no-store" });
    const data = await res.json().catch(() => ({}));
    if (res.status === 423) throw new Locked(data.error || "Vault is locked");
    if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);

    const key = getMasterKey();
    if (!key) throw new Locked("Vault key not found in session");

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

    const wireBody = {
      title: String(payload.name || payload.title || "Account"),
      username: payload.username ? String(payload.username) : null,
      password: payload.password ? String(payload.password) : "",
      notes: payload.notes ? String(payload.notes) : "",
      uri: payload.uri ? String(payload.uri) : "",
      category: String(payload.type || payload.category || "Logins"),
      favorite: !!payload.favorite,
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

    const key = getMasterKey();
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
    const wireBody = {
      title: payload.name || payload.title,
      username: payload.username !== undefined ? payload.username : undefined,
      password: payload.password !== undefined ? payload.password : undefined,
      notes: payload.notes !== undefined ? payload.notes : undefined,
      uri: payload.uri !== undefined ? payload.uri : undefined,
      category: payload.type || payload.category,
      favorite: payload.favorite,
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

    if (data.password !== undefined) {
      return { password: data.password || "" } as unknown as T;
    }

    const key = getMasterKey();
    if (!key) throw new Locked("Vault is locked");

    const sec = await decryptData<DecryptedSecret>(key, data.secretEnc, data.secretIv);
    const ver = data.version === "current" || !data.version ? null : Number(data.version);
    const pw = ver !== null ? sec.passwordHistory?.[ver]?.password : sec.password;
    return { password: pw || "" } as unknown as T;
  }

  // Intercept /accounts/:id/change (POST)
  const matchChange = /^\/accounts\/([^/?]+)\/change$/.exec(path);
  if (matchChange && method === "POST") {
    const reqBody = (init.body || {}) as { password?: string; reason?: string; note?: string; viewPassword?: string };
    const res = await fetch(`/api/vault${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(reqBody),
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

export const ACTION_LABELS: Record<string, string> = {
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
