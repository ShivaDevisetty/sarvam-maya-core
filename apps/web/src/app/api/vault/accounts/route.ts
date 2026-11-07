import { prisma } from "@/lib/prisma";
import { json, vaultUser } from "@/lib/vault/guard";
import { readSealedEntry } from "@/lib/vault/keyRecord";
import { DEFAULT_COLLECTIONS } from "@/lib/vault/model";
import { passwordRisk } from "@/lib/vault/risk";
import { listVaultItems, createVaultItem } from "@/lib/vaultActions";

// GET /api/vault/accounts -> returns all vault items and collections.
export async function GET(request: Request) {
  const auth = await vaultUser();
  if (auth.error) return auth.error;

  const url = new URL(request.url);
  const categoryParam = url.searchParams.get("category") || url.searchParams.get("collection") || undefined;

  const result = await listVaultItems(categoryParam);
  if (!result.success) {
    return json({ error: result.error }, 500);
  }

  const q = url.searchParams.get("q")?.trim().toLowerCase();
  const items = (result.items || []).filter((i) => !q || [i.title, i.username, i.uri].some((text) => text?.toLowerCase().includes(q)));

  return json({
    items: items.map((i) => ({
      id: i.id,
      title: i.title,
      username: i.username,
      category: i.category,
      collection: i.category,
      favorite: i.favorite,
      // A format-2 entry's risk is worked out in the browser after it opens it (only while the vault is open).
      risk: i.format === 2 ? null : passwordRisk(i.password ?? "", i.updatedAt),
      notes: i.notes,
      uri: i.uri,
      createdAt: i.createdAt,
      updatedAt: i.updatedAt,
      format: i.format,
      ...(i.sealed ? { ciphertext: i.sealed.ciphertext, iv: i.sealed.iv } : {}),
    })),
    collections: DEFAULT_COLLECTIONS,
    total: items.length,
  });
}

// POST /api/vault/accounts -> creates a new vault item. Once the browser key is set up (ADR 0014), only sealed entries
// ({ sealed: { ciphertext, iv } }, format 2) are taken: a plain password would reach the server.
export async function POST(request: Request) {
  const auth = await vaultUser();
  if (auth.error) return auth.error;

  const body = await request.json().catch(() => ({}));
  const title = String(body.title || body.name || "Account");
  const category = String(body.category || body.type || "Logins");

  const keySetUp = !!(await prisma.vaultKey.findUnique({ where: { userId: auth.userId }, select: { userId: true } }));
  const sealed = body.sealed === undefined ? undefined : readSealedEntry(body.sealed);
  if (sealed === null) return json({ error: "Bad sealed entry" }, 400);
  if (keySetUp && !sealed) return json({ error: "This vault encrypts in the browser. Reload the page and try again.", reload: true }, 400);
  if (!keySetUp && sealed) return json({ error: "Set a master password first." }, 409);

  const result = await createVaultItem({
    title,
    sealed,
    username: body.username ? String(body.username) : null,
    password: body.password ? String(body.password) : undefined,
    notes: body.notes ? String(body.notes) : undefined,
    uri: body.uri ? String(body.uri) : undefined,
    category,
    favorite: !!body.favorite,
  });

  if (!result.success || !result.item) {
    return json({ error: result.error || "Failed to create vault item" }, 400);
  }

  return json({ id: result.item.id }, 201);
}
