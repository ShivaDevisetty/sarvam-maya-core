// Identity rows are all user-defined; nothing is pre-filled.
export const EXPIRY_KINDS = ["date", "never", "na"] as const;
export type ExpiryKind = (typeof EXPIRY_KINDS)[number];

export const IDENTITY_STATUSES = ["Active", "Never expires", "Expired"] as const;
export type IdentityStatus = (typeof IDENTITY_STATUSES)[number];

// Days before expiry at which a dated document turns Medium ("Expiring soon"). Rules: lib/identityFindings.ts.
export { EXPIRING_SOON_DAYS } from "./identityFindings";

// Proof photos and PDFs attached to a record live in Files under this folder (Photos for images, Documents for PDFs).
export const IDENTITY_FOLDER = "Identity & Legal";
