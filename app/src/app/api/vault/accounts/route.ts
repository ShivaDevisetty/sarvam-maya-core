import { prisma } from "@/lib/prisma";
import { json, logVault, vaultError, vaultUser } from "@/lib/vault/guard";
import { BACKUP_TYPES, MAX_BACKUP_BYTES, matches, orgContext, readAccount, rows } from "@/lib/vault/data";
import { withFields } from "@/lib/vault/model";
import { computeRisk } from "@/lib/vault/session";
import { addVaultShortcut } from "@/lib/vault/files";

// GET /api/vault/accounts?q=&collection= -> accounts with risk and check-out, never secrets.
export async function GET(request: Request) {
  const auth = await vaultUser();
  if (auth.error) return auth.error;
  try {
    const url = new URL(request.url);
    const q = url.searchParams.get("q") ?? "";
    const collection = url.searchParams.get("collection") ?? "";
    const ctx = await orgContext(auth.bw);
    const all = await rows(auth.userId, await auth.bw.items(), ctx.names);
    const shown = all.filter((r) => (!collection || r.collectionId === collection) && (!q.trim() || matches(r, q))).sort((a, b) => a.name.localeCompare(b.name));
    return json({ accounts: shown, total: all.length, collections: ctx.collections });
  } catch (e) {
    return vaultError(e);
  }
}

// POST /api/vault/accounts (multipart or JSON) -> a new Vaultwarden login item in the chosen collection, with the pd_*
// fields, and the optional backup-codes file as an attachment (+ a locked shortcut in Files > Documents > Vault).
export async function POST(request: Request) {
  const auth = await vaultUser();
  if (auth.error) return auth.error;
  try {
    const isForm = (request.headers.get("content-type") ?? "").includes("multipart/form-data");
    const form = isForm ? await request.formData() : null;
    const body: Record<string, unknown> = form ? Object.fromEntries([...form.entries()].filter(([, v]) => typeof v === "string")) : await request.json();
    if (form) body.twofaTypes = form.getAll("twofaTypes").map(String);
    const file = form?.get("backupFile");
    const ctx = await orgContext(auth.bw);
    if (!ctx.orgId) return json({ error: "The Pi-Dashboard organization is missing in Vaultwarden (see VAULT.md)" }, 409);
    const items = await auth.bw.items();
    const v = readAccount(body, new Set(ctx.collections.map((c) => c.id)), items, true);
    if (typeof v === "string") return json({ error: v }, 400);
    if (file instanceof File && file.size) {
      if (!v.twofaEnabled) return json({ error: "A backup codes file goes with two-step verification" }, 400);
      if (!BACKUP_TYPES.test(file.name) || file.size > MAX_BACKUP_BYTES) return json({ error: "Backup codes: a PDF, PNG, JPG or TXT up to 10 MB" }, 400);
    }
    const created = await auth.bw.createItem({
      organizationId: ctx.orgId, collectionIds: [v.collectionId], folderId: null, type: 1, name: v.name, notes: v.notes || null, favorite: false, reprompt: 0,
      fields: withFields([], v), login: { username: v.username, password: v.password, totp: null, uris: v.uri ? [{ match: null, uri: v.uri }] : [] },
    });
    let item = created;
    if (file instanceof File && file.size) {
      item = await auth.bw.addAttachment(created.id, file);
      const att = item.attachments?.find((a) => a.fileName === file.name);
      if (att) await addVaultShortcut(auth.userId, created.id, att.id, file.name, v.name);
    }
    await prisma.vaultMeta.upsert({ where: { itemId: created.id }, create: { itemId: created.id, lastChangedBy: auth.userId, lastChangedAt: new Date() }, update: {} });
    await logVault(auth.userId, created.id, "create");
    computeRisk(auth.userId, await auth.bw.items());
    return json({ id: created.id }, 201);
  } catch (e) {
    return vaultError(e);
  }
}
