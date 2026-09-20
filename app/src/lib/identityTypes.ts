// Identity rows are all user-defined; nothing is pre-filled.
export const EXPIRY_KINDS = ["date", "never", "na"] as const;
export type ExpiryKind = (typeof EXPIRY_KINDS)[number];

export const IDENTITY_STATUSES = ["Active", "Never expires", "Expired"] as const;
export type IdentityStatus = (typeof IDENTITY_STATUSES)[number];

// Days before expiry at which a dated row gets the "Expiring soon" hint.
export const EXPIRING_SOON_DAYS = 90;
