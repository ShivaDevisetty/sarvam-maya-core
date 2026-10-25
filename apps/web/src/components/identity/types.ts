import type { StoredFile } from "@/components/files/FilePreview";
import type { ExpiryKind } from "@/lib/identityTypes";
import { dateLocale } from "@/lib/displayState";

export type Proof = StoredFile;

// One document as the page holds it. id null = new, not saved yet.
export type Doc = {
  key: string;
  id: string | null;
  identityType: string;
  idNumber: string;
  issueDate: string; // yyyy-mm-dd or ""
  expiryDate: string;
  expiryKind: ExpiryKind;
  notes: string;
  reviewState: string | null;
  proofs: Proof[];
  createdAt: string | null;
  updatedAt: string | null;
};

export type DocFields = Pick<Doc, "identityType" | "idNumber" | "issueDate" | "expiryDate" | "expiryKind" | "notes">;

export const SEV_VAR = { High: "var(--sev-high)", Medium: "var(--sev-med)", Low: "var(--sev-low)", Info: "var(--sev-info)", Passed: "var(--sev-ok)" } as const;
export const fmtDate = (ymd: string) => (ymd ? new Date(`${ymd}T00:00`).toLocaleDateString(dateLocale(), { day: "numeric", month: "short", year: "numeric" }) : "—");
export const masked = (value: string) => (!value ? "—" : value.length <= 4 ? "•".repeat(value.length) : `${"•".repeat(Math.min(6, value.length - 4))}${value.slice(-4)}`);
