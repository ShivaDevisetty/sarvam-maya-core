import { dataOwnerOf } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

// Backup-code attachments live in Vaultwarden only. Files > Documents > Vault gets a locked shortcut (no bytes on
// disk): providerPath "vault:<itemId>/<attachmentId>", and opening it goes through the vault's reason dialog.
export const VAULT_PREFIX = "vault:";
export const isVaultShortcut = (providerPath: string) => providerPath.startsWith(VAULT_PREFIX);

export async function addVaultShortcut(userId: string, itemId: string, attachmentId: string, fileName: string, accountName: string) {
  const owner = await dataOwnerOf(userId);
  const ext = /\.(\w+)$/.exec(fileName)?.[1]?.toLowerCase() ?? "txt";
  const mimeType = { pdf: "application/pdf", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg" }[ext] ?? "text/plain";
  const record = await prisma.fileRecord.create({
    data: { userId: owner, fileName: `${accountName} - ${fileName}`.slice(0, 200), category: "DOCUMENT", folder: "Vault", providerPath: `${VAULT_PREFIX}${itemId}/${attachmentId}`, sizeBytes: 0, mimeType },
  });
  await prisma.vaultFile.create({ data: { shortcutFileId: record.id, itemId, attachmentId } });
  return record.id;
}
