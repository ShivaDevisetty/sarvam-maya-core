import { prisma } from "@/lib/prisma";
import { moveToTrash } from "@/lib/storage/trash";

// Module documents (Fitness reports, Net Worth statements) keep their file in Files › Documents › <module folder>; the
// health_documents / financial_documents row keeps its type, title, date and owner and links the file by fileId.
type Table = "healthDocument" | "financialDocument";
type DocRow = { id: string; fileId: string | null };
const delegate = (table: Table) => prisma[table] as unknown as {
  findMany(args: { where: Record<string, unknown> }): Promise<DocRow[]>;
  deleteMany(args: { where: Record<string, unknown> }): Promise<unknown>;
};

// The browser uploads a module's file to Files first (straight to storage, see lib/uploadClient.ts), then the module's
// route claims it by id: this owner's, in the module's folder, not in the Trash and not linked to a document yet.
// A file that fails the module's own rules goes to the Trash, so nothing half-saved is left in the folder.
export async function claimModuleFile(userId: string, fileId: unknown, folder: string, rules: { allowed: RegExp; maxBytes: number; typesText: string }) {
  if (typeof fileId !== "string" || !fileId) return { error: "Choose a file" };
  const file = await prisma.fileRecord.findFirst({ where: { id: fileId, userId, folder, deletedAt: null, healthDocument: { is: null }, financialDocument: { is: null }, lifeMilestones: { none: {} }, loanAttachment: { is: null } } });
  if (!file) return { error: "Upload the file first" };
  const problem = file.sizeBytes > rules.maxBytes ? `File is larger than ${Math.round(rules.maxBytes / 1048576)} MB` : !rules.allowed.test(file.fileName) ? `Allowed types: ${rules.typesText}` : null;
  if (problem) { await moveToTrash([file.id]); return { error: problem }; }
  return { file };
}

// When the record that owns documents goes, its files move to Files › Trash (recoverable there) and the rows go.
export async function removeModuleDocs(table: Table, userId: string, where: { id?: string; ownerRef?: string }) {
  const docs = await delegate(table).findMany({ where: { userId, ...where } });
  const inFiles = docs.flatMap((d) => (d.fileId ? [d.fileId] : []));
  if (inFiles.length) await moveToTrash(inFiles);
  await delegate(table).deleteMany({ where: { id: { in: docs.map((d) => d.id) } } });
}

// Rows whose file is in the Trash are hidden (restoring the file brings them back).
export const notTrashed = { OR: [{ fileId: null }, { file: { deletedAt: null } }] };
