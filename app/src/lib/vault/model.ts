import type { BwField, BwItem } from "./bw";

// Vaultwarden login items <-> Password Vault accounts. Type, 2-step and change policy live on the item as custom
// fields, so they travel with it and show in the Bitwarden apps too. Nothing here carries a secret: account rows
// sent to the browser never include passwords, history or attachment contents.
export const FIELD = { type: "pd_type", twofaEnabled: "pd_twofa_enabled", twofaTypes: "pd_twofa_types", policy: "pd_change_policy_days" } as const;
export const TYPES = ["Mail", "Bank", "Social", "Dev", "Wi-Fi", "Shopping", "Work", "Other"] as const;
export const TWOFA_TYPES = ["Authenticator app", "SMS code", "OTP on SMS", "Email code", "Security key", "Push notification"] as const;
export const POLICIES = ["90", "180", "365", "never"] as const;
export const REASONS = ["To log in to the portal (read only)", "To update account details", "To change the password", "To recover the account", "Other: provide justification"] as const;
export const OTHER_REASON = REASONS[4];

const field = (item: BwItem, name: string) => item.fields?.find((f) => f.name === name)?.value ?? null;

export type Account = {
  id: string; name: string; username: string; uri: string | null; host: string | null; notes: string | null;
  type: string; collectionId: string | null; collection: string | null;
  twofaEnabled: boolean; twofaTypes: string[]; policy: string;
  lastChanged: string; created: string; historyCount: number;
  attachments: { id: string; fileName: string; size: number; sizeName: string }[];
};

export function hostOf(uri: string | null) {
  if (!uri) return null;
  try { return new URL(/^[a-z]+:\/\//i.test(uri) ? uri : `https://${uri}`).host; } catch { return uri; }
}

export function toAccount(item: BwItem, collections: Map<string, string>): Account {
  const uri = item.login?.uris?.[0]?.uri ?? null;
  const collectionId = item.collectionIds?.[0] ?? null;
  const types = (field(item, FIELD.twofaTypes) ?? "").split(",").map((t) => t.trim()).filter(Boolean);
  return {
    id: item.id, name: item.name, username: item.login?.username ?? "", uri, host: hostOf(uri), notes: item.notes,
    type: field(item, FIELD.type) ?? "Other", collectionId, collection: collectionId ? collections.get(collectionId) ?? null : null,
    twofaEnabled: field(item, FIELD.twofaEnabled) === "true", twofaTypes: types, policy: field(item, FIELD.policy) ?? "never",
    // "Last changed" is Vaultwarden's item revision date (VAULT prompt section 4).
    lastChanged: item.revisionDate,
    created: item.creationDate,
    historyCount: item.passwordHistory?.length ?? 0,
    attachments: (item.attachments ?? []).map((a) => ({ id: a.id, fileName: a.fileName, size: Number(a.size), sizeName: a.sizeName })),
  };
}

// The pd_* custom fields for a create/edit (keeps any other fields the item already has).
export function withFields(existing: BwField[] | undefined, v: { type: string; twofaEnabled: boolean; twofaTypes: string[]; policy: string }): BwField[] {
  const ours: BwField[] = [
    { name: FIELD.type, value: v.type, type: 0 },
    { name: FIELD.twofaEnabled, value: String(v.twofaEnabled), type: 2 },
    { name: FIELD.twofaTypes, value: v.twofaEnabled ? v.twofaTypes.join(", ") : "", type: 0 },
    { name: FIELD.policy, value: v.policy, type: 0 },
  ];
  const names = new Set<string>(Object.values(FIELD));
  return [...(existing ?? []).filter((f) => !names.has(f.name)), ...ours];
}
