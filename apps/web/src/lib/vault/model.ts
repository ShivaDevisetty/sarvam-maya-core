// Native Password Vault model and constants.
// Native CyberArk-style Vault store; types align with client-side zero-knowledge encrypted items.

export const TYPES = ["Mail", "Bank", "Social", "Dev", "Wi-Fi", "Shopping", "Work", "Other"] as const;
export const TWOFA_TYPES = ["Authenticator app", "SMS code", "OTP on SMS", "Email code", "Security key", "Push notification"] as const;
export const POLICIES = ["90", "180", "365", "never"] as const;
export const REASONS = [
  "To log in to the portal (read only)",
  "To update account details",
  "To change the password",
  "To recover the account",
  "Other: provide justification",
] as const;
export const OTHER_REASON = REASONS[4];

export const DEFAULT_COLLECTIONS = [
  { id: "personal", name: "Personal" },
  { id: "finance", name: "Finance" },
  { id: "brand", name: "Brand" },
  { id: "dev", name: "Dev" },
  { id: "home", name: "Home" },
];

export type Account = {
  id: string;
  name: string;
  username: string;
  uri: string | null;
  host: string | null;
  notes: string | null;
  type: string;
  collectionId: string | null;
  collection: string | null;
  twofaEnabled: boolean;
  twofaTypes: string[];
  policy: string;
  lastChanged: string;
  created: string;
  historyCount: number;
  attachments: { id: string; fileName: string; size: number; sizeName: string }[];
};

export type DecryptedSecret = {
  password?: string;
  passwordHistory?: { password: string; lastUsedDate: string }[];
  notes?: string | null;
  username?: string;
  uri?: string | null;
  twofaEnabled?: boolean;
  twofaTypes?: string[];
  policy?: string;
  attachments?: { id: string; fileName: string; size: number; sizeName: string; data?: string }[];
};

export function hostOf(uri: string | null) {
  if (!uri) return null;
  try {
    return new URL(/^[a-z]+:\/\//i.test(uri) ? uri : `https://${uri}`).host;
  } catch {
    return uri;
  }
}
