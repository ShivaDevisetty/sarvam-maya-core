import { prisma } from "@/lib/prisma";
import { claimModuleFile } from "@/lib/moduleDocs";
import { MODULE_FOLDERS } from "@/lib/moduleFolders";
import { moveToTrash } from "@/lib/storage/trash";

// Payment proof and documents in Budget › Loans (ADR 0020). The browser uploads each file to Files › Documents › Loans
// (lib/uploadClient.ts, straight to the account's Drive); routes then claim them here by id.
export const LOAN_FILE_RULES = { allowed: /\.(pdf|png|jpe?g|webp|gif|heic|heif)$/i, maxBytes: 10 * 1024 * 1024, typesText: "pictures or PDF" };
export const MAX_LOAN_FILES = 5;

// fileIds from a request: up to five of this owner's unlinked files in the Loans folder, checked before anything is
// written (a file that breaks the rules goes to the Trash). Nothing sent: no files.
export async function claimLoanFiles(userId: string, raw: unknown, already = 0) {
  if (raw === undefined || raw === null) return { ids: [] as string[] };
  if (!Array.isArray(raw) || raw.some((id) => typeof id !== "string" || !id)) return { error: "Files must be a list of uploaded file ids" };
  const ids = [...new Set(raw as string[])];
  if (ids.length + already > MAX_LOAN_FILES) return { error: `Up to ${MAX_LOAN_FILES} files each` };
  for (const id of ids) {
    const claimed = await claimModuleFile(userId, id, MODULE_FOLDERS.loans, LOAN_FILE_RULES);
    if (!claimed.file) return { error: claimed.error };
  }
  return { ids };
}

// Before an entry, a loan or a payment goes, its files move to Files › Trash (recoverable there); the link rows go
// with the record (ON DELETE CASCADE).
export async function trashLoanFiles(userId: string, where: { cashflowEntryId?: string; cashflowPaymentId?: string; loanId?: string; loanPaymentId?: string }) {
  const or = [
    ...(where.cashflowEntryId ? [{ cashflowEntryId: where.cashflowEntryId }, { cashflowPayment: { entryId: where.cashflowEntryId } }] : []),
    ...(where.cashflowPaymentId ? [{ cashflowPaymentId: where.cashflowPaymentId }] : []),
    ...(where.loanId ? [{ loanId: where.loanId }, { loanPayment: { loanId: where.loanId } }] : []),
    ...(where.loanPaymentId ? [{ loanPaymentId: where.loanPaymentId }] : []),
  ];
  if (!or.length) return;
  const rows = await prisma.loanAttachment.findMany({ where: { userId, OR: or }, select: { fileId: true } });
  if (rows.length) await moveToTrash(rows.map((r) => r.fileId));
}
