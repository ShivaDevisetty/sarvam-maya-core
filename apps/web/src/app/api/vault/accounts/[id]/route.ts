import { prisma } from "@/lib/prisma";
import { json, logVault, vaultUser } from "@/lib/vault/guard";
import { versions } from "@/lib/vault/data";

type Params = { params: Promise<{ id: string }> };
const ACCESS = ["show", "copy", "open-file", "show-version", "copy-version"];

// GET /api/vault/accounts/:id -> details and metadata for an encrypted vault item.
export async function GET(_request: Request, { params }: Params) {
  const auth = await vaultUser();
  if (auth.error) return auth.error;
  const { id } = await params;

  const item = await prisma.vaultItem.findFirst({
    where: { id, userId: auth.ownerId },
  });
  if (!item) return json({ error: "Account not found" }, 404);

  const [meta, activities, vers, users] = await Promise.all([
    prisma.vaultMeta.findUnique({ where: { itemId: id } }),
    prisma.vaultActivity.findMany({
      where: { itemId: id },
      include: { user: { select: { name: true } } },
      orderBy: { createdAt: "desc" },
      take: 200,
    }),
    versions(id, item.createdAt),
    prisma.user.findMany({ select: { id: true, name: true } }),
  ]);

  const names = new Map(users.map((u) => [u.id, u.name]));
  const access = activities.find((a) => ACCESS.includes(a.action));

  return json({
    item: {
      id: item.id,
      category: item.category,
      collection: item.collection,
      titleEnc: item.titleEnc,
      titleIv: item.titleIv,
      secretEnc: item.secretEnc,
      secretIv: item.secretIv,
      createdAt: item.createdAt.toISOString(),
      updatedAt: item.updatedAt.toISOString(),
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
  const { titleEnc, titleIv, secretEnc, secretIv, category, collection } = body;

  const existing = await prisma.vaultItem.findFirst({
    where: { id, userId: auth.ownerId },
  });
  if (!existing) return json({ error: "Account not found" }, 404);

  await prisma.vaultItem.update({
    where: { id },
    data: {
      ...(titleEnc ? { titleEnc: String(titleEnc) } : {}),
      ...(titleIv ? { titleIv: String(titleIv) } : {}),
      ...(secretEnc ? { secretEnc: String(secretEnc) } : {}),
      ...(secretIv ? { secretIv: String(secretIv) } : {}),
      ...(category ? { category: String(category) } : {}),
      ...(collection !== undefined ? { collection: collection ? String(collection) : null } : {}),
    },
  });

  await logVault(auth.userId, id, "edit");
  return json({ ok: true });
}

// DELETE /api/vault/accounts/:id -> deletes the vault item.
export async function DELETE(_request: Request, { params }: Params) {
  const auth = await vaultUser();
  if (auth.error) return auth.error;
  const { id } = await params;

  const existing = await prisma.vaultItem.findFirst({
    where: { id, userId: auth.ownerId },
  });
  if (!existing) return json({ error: "Account not found" }, 404);

  await prisma.vaultItem.delete({ where: { id } });
  await logVault(auth.userId, id, "delete");
  return json({ ok: true });
}

