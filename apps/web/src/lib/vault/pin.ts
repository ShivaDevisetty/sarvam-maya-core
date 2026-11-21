// The vault PIN's server-side rules (ADR 0025). No "@/" imports: pin.check.ts runs this under plain ts-node.
export const MAX_PIN_TRIES = 5; // wrong PINs in a row on one device before its PIN is deleted
export const MAX_PIN_DEVICES = 10; // devices with a PIN, per account

// The proof is base64 of 32 bytes (lib/vault/crypto.ts fromPin): 44 characters ending in "=".
export const isPinProof = (value: unknown): value is string => typeof value === "string" && /^[A-Za-z0-9+/]{43}=$/.test(value);

// Which existing device PINs to drop so a new one fits under MAX_PIN_DEVICES: the least recently used (never used:
// the oldest set) first.
export function devicesToDrop(devices: { id: string; lastUsedAt: Date | null; createdAt: Date }[], max = MAX_PIN_DEVICES): string[] {
  const extra = devices.length - (max - 1);
  if (extra <= 0) return [];
  const when = (d: { lastUsedAt: Date | null; createdAt: Date }) => (d.lastUsedAt ?? d.createdAt).getTime();
  return [...devices].sort((a, b) => when(a) - when(b)).slice(0, extra).map((d) => d.id);
}

// What's left after `failures` counted tries (the current one included); 0 means the PIN goes.
export const triesLeft = (failures: number) => Math.max(0, MAX_PIN_TRIES - failures);

// A short name for the device ("Chrome on Windows"), from what the browser says; never empty, never long.
export function pinLabel(value: unknown) {
  const text = typeof value === "string" ? value.replace(/[\u0000-\u001f]/g, "").trim().slice(0, 60) : "";
  return text || "This device";
}
