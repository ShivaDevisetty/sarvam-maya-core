import { prisma } from "@/lib/prisma";

// Client for the Bitwarden CLI local API ("bw serve"), one instance per admin (docker-compose: bw-admin on 8087,
// bw-backup on 8088), both on 127.0.0.1 in the app's network namespace. Once unlocked, bw serve hands out secrets
// without authentication, so it must never be reachable from anywhere else, and callers must check the signed-in
// admin, the reason and the view password BEFORE asking it for a secret.
// API: https://bitwarden.com/help/vault-management-api/ (unlock, lock, sync, list, object/item, generate, attachment).

export class VaultOffline extends Error { constructor(msg = "Vaultwarden offline") { super(msg); } }
export class VaultLocked extends Error { constructor() { super("Vault is locked"); } }

const TIMEOUT_MS = 20_000;

// The primary account (no dataOwnerId) uses bw-admin; Admin_Backup (shares the primary's data) uses bw-backup.
export async function serveUrlFor(userId: string) {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { dataOwnerId: true } });
  return user?.dataOwnerId ? process.env.BW_SERVE_BACKUP || "http://127.0.0.1:8088" : process.env.BW_SERVE_ADMIN || "http://127.0.0.1:8087";
}

export type BwStatus = { status: "unauthenticated" | "locked" | "unlocked"; lastSync: string | null; userEmail: string | null; serverUrl: string | null };

export class Bw {
  constructor(private base: string) {}
  static async forUser(userId: string) { return new Bw(await serveUrlFor(userId)); }

  private async raw(method: string, path: string, body?: unknown, init: RequestInit = {}): Promise<Response> {
    try {
      return await fetch(`${this.base}${path}`, {
        method, signal: AbortSignal.timeout(TIMEOUT_MS), cache: "no-store",
        headers: body !== undefined && !(body instanceof FormData) ? { "Content-Type": "application/json" } : undefined,
        body: body === undefined ? undefined : body instanceof FormData ? body : JSON.stringify(body),
        ...init,
      });
    } catch {
      throw new VaultOffline();
    }
  }

  private async call<T = unknown>(method: string, path: string, body?: unknown): Promise<T> {
    const res = await this.raw(method, path, body);
    const text = await res.text();
    let json: { success?: boolean; data?: T; message?: string } = {};
    try { json = JSON.parse(text); } catch { /* not JSON */ }
    if (res.status === 401 || /locked/i.test(json.message ?? "")) throw new VaultLocked();
    if (!res.ok || json.success === false) throw new Error(json.message || `bw serve ${method} ${path}: ${res.status}`);
    return json.data as T;
  }

  async status(): Promise<BwStatus> {
    const d = await this.call<{ template: BwStatus }>("GET", "/status");
    return d.template;
  }
  // The master password goes straight through; it is never stored or logged by the dashboard.
  async unlock(masterPassword: string) {
    const res = await this.raw("POST", "/unlock", { password: masterPassword });
    const json = await res.json().catch(() => ({}));
    return res.ok && json.success !== false;
  }
  lock() { return this.call("POST", "/lock"); }
  sync() { return this.call("POST", "/sync"); }
  async items(): Promise<BwItem[]> { return (await this.call<{ data: BwItem[] }>("GET", "/list/object/items")).data; }
  item(id: string) { return this.call<BwItem>("GET", `/object/item/${encodeURIComponent(id)}`); }
  createItem(item: Partial<BwItem>) { return this.call<BwItem>("POST", "/object/item", item); }
  editItem(id: string, item: Partial<BwItem>) { return this.call<BwItem>("PUT", `/object/item/${encodeURIComponent(id)}`, item); }
  setCollections(id: string, collectionIds: string[]) { return this.call<BwItem>("PUT", `/object/item-collections/${encodeURIComponent(id)}`, collectionIds); }
  async organizations(): Promise<{ id: string; name: string }[]> { return (await this.call<{ data: { id: string; name: string }[] }>("GET", "/list/object/organizations")).data; }
  async collections(orgId: string): Promise<{ id: string; name: string }[]> { return (await this.call<{ data: { id: string; name: string }[] }>("GET", `/list/object/org-collections?organizationid=${encodeURIComponent(orgId)}`)).data; }
  async generate(opts: Record<string, string | number | boolean>) {
    const q = new URLSearchParams(Object.entries(opts).map(([k, v]) => [k, String(v)]));
    return (await this.call<{ data: string }>("GET", `/generate?${q}`)).data;
  }
  // Attachment bytes as a stream: passed through to the browser once, never written to disk.
  async attachment(itemId: string, attachmentId: string): Promise<Response> {
    const res = await this.raw("GET", `/object/attachment/${encodeURIComponent(attachmentId)}?itemid=${encodeURIComponent(itemId)}`);
    if (res.status === 401) throw new VaultLocked();
    if (!res.ok) throw new Error(`attachment: ${res.status}`);
    return res;
  }
  async addAttachment(itemId: string, file: File) {
    const form = new FormData();
    form.append("file", file, file.name);
    const res = await this.raw("POST", `/attachment?itemid=${encodeURIComponent(itemId)}`, form);
    if (!res.ok) throw new Error(`attachment upload: ${res.status} ${(await res.text()).slice(0, 200)}`);
    return (await res.json()).data as BwItem;
  }
}

export type BwField = { name: string; value: string | null; type: number };
export type BwItem = {
  id: string; organizationId: string | null; collectionIds: string[]; folderId: string | null; type: number;
  name: string; notes: string | null; favorite: boolean; reprompt: number; fields?: BwField[];
  login?: { username: string | null; password: string | null; totp: string | null; uris?: { match: number | null; uri: string }[] };
  passwordHistory?: { lastUsedDate: string; password: string }[] | null;
  attachments?: { id: string; fileName: string; size: string; sizeName: string; url: string }[];
  revisionDate: string; creationDate: string; deletedDate: string | null;
};
