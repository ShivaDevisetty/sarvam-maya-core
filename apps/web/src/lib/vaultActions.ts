// Server only, reached through /api/vault/*, which check the unlock and the view password first.
import { getServerSession } from "next-auth";
import { revalidatePath } from "next/cache";
import { authOptions, dataOwnerOf, isAuthorizedUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { encryptPayload, decryptPayload } from "@/lib/fieldCrypto";
import { logVault } from "@/lib/vault/guard";
import { checkVaultQuota } from "@/lib/quotas";

export interface VaultSecretPayload {
  password?: string;
  notes?: string;
  uri?: string;
  cardHolder?: string;
  cardNumber?: string;
  cardExpiry?: string;
  cardCvv?: string;
  extraFields?: Record<string, unknown>;
}

export interface CreateVaultItemInput {
  title: string;
  username?: string | null;
  category?: string; // "Logins" | "Cards" | "Secure Notes" | ...
  favorite?: boolean;
  password?: string;
  notes?: string;
  uri?: string;
  extraFields?: Record<string, unknown>;
}

export interface UpdateVaultItemInput {
  title?: string;
  username?: string | null;
  category?: string;
  favorite?: boolean;
  password?: string;
  notes?: string;
  uri?: string;
  extraFields?: Record<string, unknown>;
}

export interface VaultItemDto {
  id: string;
  title: string;
  username: string | null;
  category: string;
  favorite: boolean;
  createdAt: string;
  updatedAt: string;
  password?: string;
  notes?: string;
  uri?: string;
  extraFields?: Record<string, unknown>;
}

/**
 * Lists all native Prisma Vault items for the authenticated admin user.
 * Decrypts AES-256-GCM ciphertext payloads server-side.
 */
export async function listVaultItems(
  categoryFilter?: string
): Promise<{ success: boolean; items?: VaultItemDto[]; error?: string }> {
  const session = await getServerSession(authOptions);
  const user = session?.user as { id: string; role: string } | undefined;
  if (!user || !isAuthorizedUser(user.role)) {
    return { success: false, error: "Unauthorized" };
  }
  const ownerId = await dataOwnerOf(user.id);

  try {
    const records = await prisma.vaultItem.findMany({
      where: {
        userId: ownerId,
        ...(categoryFilter && categoryFilter !== "All" ? { category: categoryFilter } : {}),
      },
      orderBy: [
        { favorite: "desc" },
        { updatedAt: "desc" },
      ],
    });

    const items: VaultItemDto[] = records.map((rec) => {
      let decrypted: VaultSecretPayload = {};
      if (rec.ciphertext && rec.iv && rec.authTag) {
        try {
          const plain = decryptPayload({
            ciphertext: rec.ciphertext,
            iv: rec.iv,
            tag: rec.authTag,
            keyVersion: 1,
          });
          decrypted = JSON.parse(plain);
        } catch {
          decrypted = {};
        }
      }

      return {
        id: rec.id,
        title: rec.title,
        username: rec.username,
        category: rec.category,
        favorite: rec.favorite,
        createdAt: rec.createdAt.toISOString(),
        updatedAt: rec.updatedAt.toISOString(),
        password: decrypted.password || "",
        notes: decrypted.notes || "",
        uri: decrypted.uri || "",
        extraFields: decrypted.extraFields,
      };
    });

    return { success: true, items };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Failed to list vault items";
    return { success: false, error: msg };
  }
}

/**
 * Retrieves a single vault item by ID.
 */
export async function getVaultItem(
  id: string
): Promise<{ success: boolean; item?: VaultItemDto; error?: string }> {
  const session = await getServerSession(authOptions);
  const user = session?.user as { id: string; role: string } | undefined;
  if (!user || !isAuthorizedUser(user.role)) {
    return { success: false, error: "Unauthorized" };
  }
  const ownerId = await dataOwnerOf(user.id);

  try {
    const rec = await prisma.vaultItem.findFirst({
      where: { id, userId: ownerId },
    });

    if (!rec) {
      return { success: false, error: "Vault item not found" };
    }

    let decrypted: VaultSecretPayload = {};
    if (rec.ciphertext && rec.iv && rec.authTag) {
      try {
        const plain = decryptPayload({
          ciphertext: rec.ciphertext,
          iv: rec.iv,
          tag: rec.authTag,
          keyVersion: 1,
        });
        decrypted = JSON.parse(plain);
      } catch {
        decrypted = {};
      }
    }

    return {
      success: true,
      item: {
        id: rec.id,
        title: rec.title,
        username: rec.username,
        category: rec.category,
        favorite: rec.favorite,
        createdAt: rec.createdAt.toISOString(),
        updatedAt: rec.updatedAt.toISOString(),
        password: decrypted.password || "",
        notes: decrypted.notes || "",
        uri: decrypted.uri || "",
        extraFields: decrypted.extraFields,
      },
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Failed to retrieve vault item";
    return { success: false, error: msg };
  }
}

/**
 * Creates a new native Prisma Vault item.
 * Encrypts sensitive fields with AES-256-GCM before saving to database.
 */
export async function createVaultItem(
  input: CreateVaultItemInput
): Promise<{ success: boolean; item?: VaultItemDto; error?: string }> {
  const session = await getServerSession(authOptions);
  const user = session?.user as { id: string; role: string } | undefined;
  if (!user || !isAuthorizedUser(user.role)) {
    return { success: false, error: "Unauthorized" };
  }
  const ownerId = await dataOwnerOf(user.id);

  if (!input.title || !input.title.trim()) {
    return { success: false, error: "Title is required" };
  }

  const quota = await checkVaultQuota(ownerId);
  if (!quota.allowed) {
    return { success: false, error: quota.error };
  }

  try {
    const secretObj: VaultSecretPayload = {
      password: input.password || "",
      notes: input.notes || "",
      uri: input.uri || "",
      extraFields: input.extraFields || {},
    };

    const encrypted = encryptPayload(JSON.stringify(secretObj));

    const item = await prisma.vaultItem.create({
      data: {
        userId: ownerId,
        title: input.title.trim(),
        username: input.username?.trim() || null,
        ciphertext: encrypted.ciphertext,
        iv: encrypted.iv,
        authTag: encrypted.tag,
        category: input.category || "Logins",
        favorite: !!input.favorite,
      },
    });

    await logVault(user.id, item.id, "create");
    revalidatePath("/vault");

    return {
      success: true,
      item: {
        id: item.id,
        title: item.title,
        username: item.username,
        category: item.category,
        favorite: item.favorite,
        createdAt: item.createdAt.toISOString(),
        updatedAt: item.updatedAt.toISOString(),
        password: secretObj.password,
        notes: secretObj.notes,
        uri: secretObj.uri,
        extraFields: secretObj.extraFields,
      },
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Failed to create vault item";
    return { success: false, error: msg };
  }
}

/**
 * Updates an existing native Prisma Vault item.
 */
export async function updateVaultItem(
  id: string,
  input: UpdateVaultItemInput
): Promise<{ success: boolean; item?: VaultItemDto; error?: string }> {
  const session = await getServerSession(authOptions);
  const user = session?.user as { id: string; role: string } | undefined;
  if (!user || !isAuthorizedUser(user.role)) {
    return { success: false, error: "Unauthorized" };
  }
  const ownerId = await dataOwnerOf(user.id);

  try {
    const existing = await prisma.vaultItem.findFirst({
      where: { id, userId: ownerId },
    });

    if (!existing) {
      return { success: false, error: "Vault item not found" };
    }

    let existingSecret: VaultSecretPayload = {};
    if (existing.ciphertext && existing.iv && existing.authTag) {
      try {
        const plain = decryptPayload({
          ciphertext: existing.ciphertext,
          iv: existing.iv,
          tag: existing.authTag,
          keyVersion: 1,
        });
        existingSecret = JSON.parse(plain);
      } catch {
        existingSecret = {};
      }
    }

    const updatedSecret: VaultSecretPayload = {
      password: input.password !== undefined ? input.password : existingSecret.password,
      notes: input.notes !== undefined ? input.notes : existingSecret.notes,
      uri: input.uri !== undefined ? input.uri : existingSecret.uri,
      extraFields: input.extraFields !== undefined ? input.extraFields : existingSecret.extraFields,
    };

    const encrypted = encryptPayload(JSON.stringify(updatedSecret));

    const updated = await prisma.vaultItem.update({
      where: { id },
      data: {
        ...(input.title !== undefined ? { title: input.title.trim() } : {}),
        ...(input.username !== undefined ? { username: input.username ? input.username.trim() : null } : {}),
        ...(input.category !== undefined ? { category: input.category } : {}),
        ...(input.favorite !== undefined ? { favorite: input.favorite } : {}),
        ciphertext: encrypted.ciphertext,
        iv: encrypted.iv,
        authTag: encrypted.tag,
      },
    });

    await logVault(user.id, id, "edit");
    revalidatePath("/vault");

    return {
      success: true,
      item: {
        id: updated.id,
        title: updated.title,
        username: updated.username,
        category: updated.category,
        favorite: updated.favorite,
        createdAt: updated.createdAt.toISOString(),
        updatedAt: updated.updatedAt.toISOString(),
        password: updatedSecret.password,
        notes: updatedSecret.notes,
        uri: updatedSecret.uri,
        extraFields: updatedSecret.extraFields,
      },
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Failed to update vault item";
    return { success: false, error: msg };
  }
}

/**
 * Deletes a native Prisma Vault item.
 */
export async function deleteVaultItem(
  id: string
): Promise<{ success: boolean; error?: string }> {
  const session = await getServerSession(authOptions);
  const user = session?.user as { id: string; role: string } | undefined;
  if (!user || !isAuthorizedUser(user.role)) {
    return { success: false, error: "Unauthorized" };
  }
  const ownerId = await dataOwnerOf(user.id);

  try {
    const existing = await prisma.vaultItem.findFirst({
      where: { id, userId: ownerId },
    });

    if (!existing) {
      return { success: false, error: "Vault item not found" };
    }

    await prisma.vaultItem.delete({ where: { id } });
    await logVault(user.id, id, "delete");
    revalidatePath("/vault");

    return { success: true };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Failed to delete vault item";
    return { success: false, error: msg };
  }
}

/**
 * Toggles the favorite status of a vault item.
 */
export async function toggleVaultFavorite(
  id: string
): Promise<{ success: boolean; favorite?: boolean; error?: string }> {
  const session = await getServerSession(authOptions);
  const user = session?.user as { id: string; role: string } | undefined;
  if (!user || !isAuthorizedUser(user.role)) {
    return { success: false, error: "Unauthorized" };
  }
  const ownerId = await dataOwnerOf(user.id);

  try {
    const existing = await prisma.vaultItem.findFirst({
      where: { id, userId: ownerId },
      select: { id: true, favorite: true },
    });

    if (!existing) {
      return { success: false, error: "Vault item not found" };
    }

    const updated = await prisma.vaultItem.update({
      where: { id },
      data: { favorite: !existing.favorite },
      select: { favorite: true },
    });

    revalidatePath("/vault");
    return { success: true, favorite: updated.favorite };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Failed to toggle favorite";
    return { success: false, error: msg };
  }
}

export interface ImportVaultItemsInput {
  items: CreateVaultItemInput[];
  strategy: "merge" | "overwrite";
}

export interface ImportVaultResult {
  success: boolean;
  importedCount?: number;
  updatedCount?: number;
  skippedCount?: number;
  totalProcessed?: number;
  error?: string;
}

/**
 * Bulk imports decrypted vault items into native Prisma Vault store.
 * Re-encrypts each item with server-side AES-256-GCM and wraps writes in a transaction.
 */
export async function importVaultItems(
  input: ImportVaultItemsInput
): Promise<ImportVaultResult> {
  const session = await getServerSession(authOptions);
  const user = session?.user as { id: string; role: string } | undefined;
  if (!user || !isAuthorizedUser(user.role)) {
    return { success: false, error: "Unauthorized" };
  }
  const ownerId = await dataOwnerOf(user.id);

  if (!input || !Array.isArray(input.items) || input.items.length === 0) {
    return { success: false, error: "No items provided for import" };
  }

  const strategy = input.strategy === "overwrite" ? "overwrite" : "merge";

  try {
    const result = await prisma.$transaction(async (tx) => {
      const existingRecords = await tx.vaultItem.findMany({
        where: { userId: ownerId },
      });

      const existingMap = new Map<string, typeof existingRecords[0]>();
      for (const rec of existingRecords) {
        const key = `${rec.title.trim().toLowerCase()}:::${(rec.username || "").trim().toLowerCase()}`;
        existingMap.set(key, rec);
      }

      let importedCount = 0;
      let updatedCount = 0;
      let skippedCount = 0;

      for (const item of input.items) {
        const cleanTitle = (item.title || "").trim();
        if (!cleanTitle) continue;

        const cleanUsername = item.username ? item.username.trim() : null;
        const key = `${cleanTitle.toLowerCase()}:::${(cleanUsername || "").toLowerCase()}`;

        const secretObj: VaultSecretPayload = {
          password: item.password || "",
          notes: item.notes || "",
          uri: item.uri || "",
          extraFields: item.extraFields || {},
        };

        const encrypted = encryptPayload(JSON.stringify(secretObj));
        const match = existingMap.get(key);

        if (match) {
          if (strategy === "overwrite") {
            await tx.vaultItem.update({
              where: { id: match.id },
              data: {
                title: cleanTitle,
                username: cleanUsername,
                ciphertext: encrypted.ciphertext,
                iv: encrypted.iv,
                authTag: encrypted.tag,
                category: item.category || match.category || "Logins",
                favorite: item.favorite !== undefined ? item.favorite : match.favorite,
              },
            });
            updatedCount++;
          } else {
            skippedCount++;
          }
        } else {
          const created = await tx.vaultItem.create({
            data: {
              userId: ownerId,
              title: cleanTitle,
              username: cleanUsername,
              ciphertext: encrypted.ciphertext,
              iv: encrypted.iv,
              authTag: encrypted.tag,
              category: item.category || "Logins",
              favorite: Boolean(item.favorite),
            },
          });
          existingMap.set(key, created);
          importedCount++;
        }
      }

      await logVault(user.id, "bulk-import", "import");
      return { importedCount, updatedCount, skippedCount };
    });

    revalidatePath("/vault");
    return {
      success: true,
      importedCount: result.importedCount,
      updatedCount: result.updatedCount,
      skippedCount: result.skippedCount,
      totalProcessed: input.items.length,
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Failed to import vault items";
    return { success: false, error: msg };
  }
}


