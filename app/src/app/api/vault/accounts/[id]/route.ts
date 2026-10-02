import { prisma } from "@/lib/prisma";
import { checkedOutByOther, json, logVault, vaultError, vaultUser } from "@/lib/vault/guard";
import { orgContext, readAccount, rows, versions } from "@/lib/vault/data";
import { withFields } from "@/lib/vault/model";
import { computeRisk } from "@/lib/vault/session";

type Params = { params: Promise<{ id: string }> };
const ACCESS = ["show", "copy", "open-file", "show-version", "copy-version"];

// GET /api/vault/accounts/:id -> the details panel: account, risk, check-out, verified/changed, activities and
// version dates. No password and no history value leaves here.
export async function GET(_request: Request, { params }: Params) {
  const auth = await vaultUser();
  if (auth.error) return auth.error;
  const { id } = await params;
  try {
    const item = await auth.bw.item(id);
    const ctx = await orgContext(auth.bw);
    const [row] = await rows(auth.userId, [item], ctx.names);
    if (!row) return json({ error: "Not a login item" }, 404);
    const [meta, activities, vers, users] = await Promise.all([
      prisma.vaultMeta.findUnique({ where: { itemId: id } }),
      prisma.vaultActivity.findMany({ where: { itemId: id }, include: { user: { select: { name: true } } }, orderBy: { createdAt: "desc" }, take: 200 }),
      versions(item),
      prisma.user.findMany({ select: { id: true, name: true } }),
    ]);
    const names = new Map(users.map((u) => [u.id, u.name]));
    const access = activities.find((a) => ACCESS.includes(a.action));
    return json({
      account: row,
      verified: meta?.verifiedAt ? { at: meta.verifiedAt.toISOString(), by: names.get(meta.verifiedBy ?? "") ?? null } : null,
      changedBy: meta?.lastChangedBy ? names.get(meta.lastChangedBy) ?? null : null,
      lastAccess: access ? { at: access.createdAt.toISOString(), by: access.user.name, action: access.action } : null,
      activities: activities.map((a) => ({ id: a.id, at: a.createdAt.toISOString(), by: a.user.name, action: a.action, reason: a.reason, note: a.note })),
      versions: vers,
    });
  } catch (e) {
    return vaultError(e);
  }
}

// PUT /api/vault/accounts/:id -> edit name, address, username, type, collection, 2-step, policy and notes. The
// password changes only through /change (reason + view password).
export async function PUT(request: Request, { params }: Params) {
  const auth = await vaultUser();
  if (auth.error) return auth.error;
  const { id } = await params;
  try {
    const other = await checkedOutByOther(id, auth.userId);
    if (other) return json({ error: `Checked out by ${other}. Ask them to check it in.` }, 409);
    const body = await request.json().catch(() => ({}));
    const ctx = await orgContext(auth.bw);
    const item = await auth.bw.item(id);
    const v = readAccount({ ...body, password: "" }, new Set(ctx.collections.map((c) => c.id)), [], false);
    if (typeof v === "string") return json({ error: v }, 400);
    await auth.bw.editItem(id, {
      ...item, name: v.name, notes: v.notes || null, fields: withFields(item.fields, v),
      login: { ...item.login!, username: v.username, uris: v.uri ? [{ match: null, uri: v.uri }] : [] },
    });
    if (item.collectionIds?.[0] !== v.collectionId) await auth.bw.setCollections(id, [v.collectionId]);
    await logVault(auth.userId, id, "edit");
    computeRisk(auth.userId, await auth.bw.items());
    return json({ ok: true });
  } catch (e) {
    return vaultError(e);
  }
}
