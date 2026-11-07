import { prisma } from "@/lib/prisma";
import { json, vaultUser } from "@/lib/vault/guard";
import { readSealedEntry } from "@/lib/vault/keyRecord";
import { versions } from "@/lib/vault/data";
import { passwordRisk } from "@/lib/vault/risk";
import { getVaultItem, updateVaultItem, deleteVaultItem } from "@/lib/vaultActions";

type Params = { params: Promise<{ id: string }> };
const ACCESS = ["show", "copy", "open-file", "show-version", "copy-version"];

// GET /api/vault/accounts/:id -> details and metadata for an encrypted vault item.
export async function GET(_request: Request, { params }: Params) {
  const auth = await vaultUser();
  if (auth.error) return auth.error;
  const { id } = await params;

  const result = await getVaultItem(id);
  if (!result.success || !result.item) {
    return json({ error: "Account not found" }, 404);
  }
  const item = result.item;

  const [meta, activities, vers, users] = await Promise.all([
    prisma.vaultMeta.findUnique({ where: { itemId: id } }),
    prisma.vaultActivity.findMany({
      where: { itemId: id },
      include: { user: { select: { name: true } } },
      orderBy: { createdAt: "desc" },
      take: 200,
    }),
    versions(id, new Date(item.createdAt)),
    prisma.user.findMany({ select: { id: true, name: true } }),
  ]);

  const names = new Map(users.map((u) => [u.id, u.name]));
  const access = activities.find((a) => ACCESS.includes(a.action));

  return json({
    item: {
      id: item.id,
      title: item.title,
      username: item.username,
      category: item.category,
      collection: item.category,
      favorite: item.favorite,
      risk: item.format === 2 ? null : passwordRisk(item.password ?? "", item.updatedAt),
      notes: item.notes,
      uri: item.uri,
      createdAt: item.createdAt,
      updatedAt: item.updatedAt,
      format: item.format,
      ...(item.sealed ? { ciphertext: item.sealed.ciphertext, iv: item.sealed.iv } : {}),
    },
    changedBy: meta?.lastChangedBy ? names.get(meta.lastChangedBy) ?? null : null,
    lastAccess: access
      ? { at: access.createdAt.toISOString(), by: access.user.name, action: access.action }
      : null,
    activities: activities.map((a) => ({
      id: a.id,
      at: a.createdAt.toISOString(),
      by: a.user.name,
      action: a.action,
      reason: a.reason,
      note: a.note,
    })),
    versions: vers,
  });
}

// PUT /api/vault/accounts/:id -> updates the encrypted vault item.
export async function PUT(request: Request, { params }: Params) {
  const auth = await vaultUser();
  if (auth.error) return auth.error;
  const { id } = await params;

  const body = await request.json().catch(() => ({}));
  const sealed = body.sealed === undefined ? undefined : readSealedEntry(body.sealed);
  if (sealed === null) return json({ error: "Bad sealed entry" }, 400);
  const result = await updateVaultItem(id, {
    sealed,
    title: body.title || body.name,
    username: body.username,
    category: body.category || body.type,
    favorite: body.favorite,
    password: body.password,
    notes: body.notes,
    uri: body.uri,
  });

  if (!result.success) return json({ error: result.error }, 400);
  return json({ ok: true });
}

// DELETE /api/vault/accounts/:id -> deletes the vault item.
export async function DELETE(_request: Request, { params }: Params) {
  const auth = await vaultUser();
  if (auth.error) return auth.error;
  const { id } = await params;

  const result = await deleteVaultItem(id);
  if (!result.success) return json({ error: result.error }, 400);
  return json({ ok: true });
}

