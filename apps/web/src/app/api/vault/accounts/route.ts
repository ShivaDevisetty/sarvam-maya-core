import { prisma } from "@/lib/prisma";
import { json, logVault, vaultUser } from "@/lib/vault/guard";
import { DEFAULT_COLLECTIONS } from "@/lib/vault/model";

// GET /api/vault/accounts -> returns all encrypted vault items and collections.
export async function GET(request: Request) {
  const auth = await vaultUser();
  if (auth.error) return auth.error;

  const url = new URL(request.url);
  const collection = url.searchParams.get("collection");

  const where: { userId: string; collection?: string } = { userId: auth.ownerId };
  if (collection) where.collection = collection;

  const items = await prisma.vaultItem.findMany({
    where,
    orderBy: { updatedAt: "desc" },
  });

  return json({
    items: items.map((i) => ({
      id: i.id,
      category: i.category,
      collection: i.collection,
      titleEnc: i.titleEnc,
      titleIv: i.titleIv,
      secretEnc: i.secretEnc,
      secretIv: i.secretIv,
      createdAt: i.createdAt.toISOString(),
      updatedAt: i.updatedAt.toISOString(),
    })),
    collections: DEFAULT_COLLECTIONS,
    total: items.length,
  });
}

// POST /api/vault/accounts -> creates a new encrypted vault item.
export async function POST(request: Request) {
  const auth = await vaultUser();
  if (auth.error) return auth.error;

  const body = await request.json().catch(() => ({}));
  const { titleEnc, titleIv, secretEnc, secretIv, category, collection } = body;

  if (!secretEnc || !secretIv) {
    return json({ error: "Missing encrypted payload" }, 400);
  }

  const item = await prisma.vaultItem.create({
    data: {
      userId: auth.ownerId,
      titleEnc: String(titleEnc || ""),
      titleIv: String(titleIv || ""),
      secretEnc: String(secretEnc),
      secretIv: String(secretIv),
      category: String(category || "Other"),
      collection: collection ? String(collection) : null,
    },
  });

  const now = new Date();
  await prisma.vaultMeta.upsert({
    where: { itemId: item.id },
    create: { itemId: item.id, lastChangedBy: auth.userId, lastChangedAt: now },
    update: { lastChangedBy: auth.userId, lastChangedAt: now },
  });

  await logVault(auth.userId, item.id, "create");
  return json({ id: item.id }, 201);
}
