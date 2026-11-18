// Files › Records: the folders modules save their uploads in (images too: module files stay off the Photos shelf).
// Stored on the Documents shelf (category DOCUMENT) with one of these folder names, but shown under Records instead.
export const MODULE_FOLDERS = { identity: "My IDs", fitness: "Fitness", banking: "Net Worth", expenses: "Spending", journey: "Journey", loans: "Loans" } as const;

// label: the name shown in Files (the folder names stay as files were stored, e.g. "Net Worth" is shown as Wealth).
export const RECORDS: { folder: string; label: string; icon: "identity" | "fitness" | "bank" | "expenses" | "journey"; description: string; module: string; href: string }[] = [
  { folder: MODULE_FOLDERS.identity, label: "My IDs", icon: "identity", description: "Passports, licences and ID proofs", module: "My IDs", href: "/identity" },
  { folder: MODULE_FOLDERS.fitness, label: "Fitness", icon: "fitness", description: "DEXA scans, blood reports, diet plans", module: "Fitness", href: "/fitness" },
  { folder: MODULE_FOLDERS.banking, label: "Wealth", icon: "bank", description: "Statements and account documents", module: "Wealth", href: "/banking" },
  { folder: MODULE_FOLDERS.expenses, label: "Cashflow", icon: "expenses", description: "Logos for the accounts you pay from", module: "Cashflow", href: "/budget" },
  { folder: MODULE_FOLDERS.journey, label: "My Journey", icon: "journey", description: "Certificates, blueprints and photos from My Journey", module: "My Journey", href: "/profile/journey" },
  { folder: MODULE_FOLDERS.loans, label: "Loans", icon: "bank", description: "Payment proof, promissory notes and loan agreements", module: "Cashflow", href: "/budget?tab=loans" },
];
export const RECORD_FOLDERS: string[] = RECORDS.map((r) => r.folder);
// A file that belongs to Records (it lives on the Documents shelf, in a module folder).
export const isRecord = (f: { category: string; folder?: string | null }) => f.category === "DOCUMENT" && !!f.folder && RECORD_FOLDERS.includes(f.folder);
export const recordsHref = (folder: string) => `/files?records=${encodeURIComponent(folder)}`;
