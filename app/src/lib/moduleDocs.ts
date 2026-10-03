import { readFile, unlink } from "fs/promises";
import { prisma } from "@/lib/prisma";
import { documentPath } from "@/lib/bankingServer";
import { saveUpload } from "@/lib/fileStore";
import { moveToTrash } from "@/lib/storage/trash";

// Module documents (Fitness reports, Net Worth statements) keep their file in Files › Documents › <module folder>; the
// health_documents / financial_documents row keeps its type, title, date and owner and links the file by fileId.
type Table = "healthDocument" | "financialDocument";
type DocRow = { id: string; fileId: string | null; providerPath: string; fileName: string; mimeType: string };
const delegate = (table: Table) => prisma[table] as unknown as {
  findMany(args: { where: Record<string, unknown> }): Promise<DocRow[]>;
  update(args: { where: { id: string }; data: Record<string, unknown> }): Promise<unknown>;
  deleteMany(args: { where: Record<string, unknown> }): Promise<unknown>;
};

// Save an upload for a module: always on the Documents shelf (images too), in the module's folder.
export const saveModuleFile = (userId: string, file: File, folder: string) => saveUpload(userId, file, { folder, shelf: "DOCUMENT" });

// Uploads from before modules used Files sat under <storage>/<user>/<module>. Move each into Files once, keeping the
// row (title, type, date, link). Missing files are left as they are.
// ponytail: in-process lock per user and table so two page loads never move the same file twice; fine for one Node process.
const adopting = new Map<string, Promise<void>>();
export function adoptLegacyDocs(table: Table, userId: string, folder: string) {
  const key = `${table}:${userId}`;
  const running = adopting.get(key);
  if (running) return running;
  const job = (async () => {
    for (const d of await delegate(table).findMany({ where: { userId, fileId: null } })) {
      const absolute = documentPath(d.providerPath);
      const bytes = absolute ? await readFile(absolute).catch(() => null) : null;
      if (!absolute || !bytes) continue;
      const record = await saveModuleFile(userId, new File([bytes], d.fileName, { type: d.mimeType }), folder);
      await delegate(table).update({ where: { id: d.id }, data: { fileId: record.id, providerPath: record.providerPath } });
      await unlink(absolute).catch(() => undefined);
    }
  })().finally(() => adopting.delete(key));
  adopting.set(key, job);
  return job;
}

// When the record that owns documents goes, its files move to Files › Trash (recoverable there) and the rows go;
// an old upload still outside Files is deleted from disk.
export async function removeModuleDocs(table: Table, userId: string, where: { id?: string; ownerRef?: string }) {
  const docs = await delegate(table).findMany({ where: { userId, ...where } });
  const inFiles = docs.flatMap((d) => (d.fileId ? [d.fileId] : []));
  if (inFiles.length) await moveToTrash(inFiles);
  for (const d of docs.filter((d) => !d.fileId)) { const absolute = documentPath(d.providerPath); if (absolute) await unlink(absolute).catch(() => undefined); }
  await delegate(table).deleteMany({ where: { id: { in: docs.map((d) => d.id) } } });
}

// Rows whose file is in the Trash are hidden (restoring the file brings them back).
export const notTrashed = { OR: [{ fileId: null }, { file: { deletedAt: null } }] };
