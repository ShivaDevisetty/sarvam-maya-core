import { readdir, stat } from "node:fs/promises";
import path from "node:path";
import { prisma } from "@/lib/prisma";
import { kindOf } from "@/lib/fileKinds";

// Space used per module for Storage overview. Files come from their recorded sizes, database modules from
// Postgres' own table sizes, the Vault from Vaultwarden's data folder.
const FINANCE_TABLES = ["transactions", "expense_accounts", "expense_categories", "expense_budgets", "expense_transactions", "bank_accounts", "credit_cards", "loans", "investment_accounts", "cash_holdings", "financial_documents", "balance_snapshots", "cashflow_entries", "cashflow_payments", "subscriptions", "bills", "fx_rates"];

export async function dirSize(dir: string): Promise<number> {
  let total = 0;
  const entries = await readdir(dir, { withFileTypes: true }).catch(() => []);
  for (const e of entries) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) total += await dirSize(p);
    else if (e.isFile()) total += (await stat(p).catch(() => null))?.size ?? 0;
  }
  return total;
}

export async function tableSizes() {
  const rows = await prisma.$queryRaw<{ name: string; bytes: bigint }[]>`
    SELECT c.relname AS name, pg_total_relation_size(c.oid) AS bytes
    FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE c.relkind = 'r' AND n.nspname = 'public'`;
  return new Map(rows.map((r) => [r.name, Number(r.bytes)]));
}

export async function moduleUsage() {
  const [files, tables, [{ size: dbSize }], vault] = await Promise.all([
    prisma.fileRecord.findMany({ select: { fileName: true, mimeType: true, sizeBytes: true, deletedAt: true, providerPath: true } }),
    tableSizes(),
    prisma.$queryRaw<{ size: bigint }[]>`SELECT pg_database_size(current_database()) AS size`,
    dirSize(process.env.VW_DATA_PATH || "/vw-data"),
  ]);
  const byKind = { PHOTO: 0, DOCUMENT: 0, VIDEO: 0, ZIP: 0 }, trash = { bytes: 0, count: 0 };
  for (const f of files) {
    if (f.providerPath.startsWith("vault:")) continue; // shortcuts; the bytes are in Vaultwarden
    if (f.deletedAt) { trash.bytes += f.sizeBytes; trash.count++; continue; }
    byKind[kindOf(f.fileName, f.mimeType)] += f.sizeBytes;
  }
  const finance = FINANCE_TABLES.reduce((sum, t) => sum + (tables.get(t) ?? 0), 0);
  return [
    { key: "photos", label: "Files · Photos", bytes: byKind.PHOTO },
    { key: "documents", label: "Files · Documents", bytes: byKind.DOCUMENT },
    { key: "videos", label: "Files · Videos", bytes: byKind.VIDEO },
    { key: "other", label: "Files · Other (archives)", bytes: byKind.ZIP },
    { key: "trash", label: `Trash (${trash.count} file${trash.count === 1 ? "" : "s"})`, bytes: trash.bytes },
    { key: "notes", label: "Notes", bytes: tables.get("notes") ?? 0 },
    { key: "chat", label: "Chatbot history", bytes: null, note: "No chatbot module yet" },
    { key: "vault", label: "Vault (Vaultwarden)", bytes: vault },
    { key: "finance", label: "Finance data", bytes: finance },
    { key: "database", label: "Database (all modules)", bytes: Number(dbSize) },
  ];
}
