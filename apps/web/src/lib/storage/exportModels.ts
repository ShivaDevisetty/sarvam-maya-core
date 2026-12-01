// What the zip export, Back up to Drive and Import carry (exportImport.ts): the signed-in admin's own records, and only
// the models named here. A model is exported because it's listed, never because it exists: check:exports fails when the
// schema gains one that's in neither list, or a sealed or secret column that isn't named. No @/ imports.

// How a model's rows belong to an account: its own userId, or its parent's.
// links: a list of other records joined without a table of its own (a budget's categories), carried as their ids.
type Owned = { parent?: string; sealed?: string[]; omit?: string[]; links?: { field: string; model: string } };
// sealed: columns that stay encrypted in the zip and open only with the same FIELD_ENCRYPTION_KEY, so a restore keeps
// them. omit: columns never written to the zip, nor read from one.
export const EXPORTED: Record<string, Owned> = {
  BodyMeasurement: {}, FitnessGoal: {}, HealthDocument: {}, DexaScan: {}, DietPhase: {}, FitnessNote: {},
  CalendarEvent: {}, Task: {}, TaskList: {}, Note: {}, FileRecord: {}, IdentityRecord: {}, Transaction: {},
  ExpenseAccount: {}, ExpenseCategory: {}, ExpenseBudget: { links: { field: "categories", model: "ExpenseCategory" } }, SavingsGoal: {},
  ExpenseTransaction: { sealed: ["amountEncrypted", "amountIv", "amountTag", "merchantBlind", "merchantEnc", "paymentRefEnc"], omit: ["clientKey"] },
  AccountReconciliation: {}, ReconciliationEvent: {}, Subscription: {}, SubscriptionCharge: { parent: "subscription" }, Bill: {}, Remittance: {}, FxThreshold: {},
  BankAccount: { sealed: ["accountNumberEnc", "routingNumberEnc"] }, CreditCard: { sealed: ["accountNumberEnc"] },
  Loan: { sealed: ["loanNumberEnc"] }, LoanPayment: { parent: "loan" }, LoanAttachment: {},
  InvestmentAccount: {}, CashHolding: {}, FinancialDocument: {}, BalanceSnapshot: {},
  CashflowEntry: {}, CashflowPayment: { parent: "entry" }, Trip: {}, LifeMilestone: {}, ItemLook: {},
};

// Never in a zip, with the reason. The daily encrypted database backup (backup.yml) covers every table.
export const LEFT_OUT: Record<string, string> = {
  User: "accounts and password hashes", InviteToken: "a way into the app", NotificationPreference: "per-account settings",
  PushSubscription: "a device's push keys", StorageConnection: "Drive credentials", StorageSettings: "storage configuration",
  CalendarFeed: "the private feed's link", VaultItem: "the Vault has its own encrypted export", VaultActivity: "the Vault",
  VaultMeta: "the Vault", VaultKey: "Vault keys", VaultPinDevice: "Vault device keys", VaultViewSecret: "Vault password hashes",
  SupportTicket: "conversations with members", SupportMessage: "conversations with members",
  AuditLog: "logs", ActivityLog: "logs", ErrorLog: "logs", LoginAttempt: "logs",
  FileThumb: "made again from the file", Geocache: "a shared cache", FxRate: "a shared cache",
};

// The filter that keeps a query to one account's rows.
export function ownerWhere(model: string, userId: string): Record<string, unknown> {
  const owned = EXPORTED[model];
  if (!owned) throw new Error(`${model} isn't exported`);
  return owned.parent ? { [owned.parent]: { userId } } : { userId };
}

// The rows whose required parent may come too: taken from the same zip, or already this account's. Import drops the
// rest, so its preview mustn't count them. A model with a userId of its own isn't decided by a parent.
export const withParent = (rows: Record<string, unknown>[], foreignKey: string, parents: Set<string>) =>
  rows.filter((row) => typeof row[foreignKey] === "string" && parents.has(row[foreignKey]));

export function withoutOmitted(model: string, row: Record<string, unknown>): Record<string, unknown> {
  const omit = EXPORTED[model]?.omit ?? [];
  return Object.fromEntries(Object.entries(row).filter(([column]) => !omit.includes(column)));
}

// Whether Import may add this row: it belonged to the account that made the zip. A zip from before the owner was
// written in its manifest (version 1) held every account's rows, so only this account's own are taken from it. A row
// without a userId of its own (a payment, a charge) is decided by its parent, which must be this account's.
export function mayImport(model: string, row: Record<string, unknown>, zipOwner: string | null, ownerId: string): boolean {
  const owned = EXPORTED[model];
  if (!owned) return false;
  return Boolean(owned.parent) || (typeof row.userId === "string" && row.userId === (zipOwner ?? ownerId));
}
