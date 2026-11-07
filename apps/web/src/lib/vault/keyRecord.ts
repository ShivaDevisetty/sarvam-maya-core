// Checks the sealed values the browser sends for the vault key (lib/vault/crypto.ts) before they're stored. The server
// can't open them; it only makes sure each is base64 of a sensible size, and that the key derivation isn't weakened.
// No "@/" imports: keyRecord.check.ts runs under plain ts-node.

export const MIN_ITERATIONS = 600_000;
export const MAX_ITERATIONS = 5_000_000;

const B64 = /^[A-Za-z0-9+/]+={0,2}$/;
const b64 = (value: unknown, min: number, max: number): value is string =>
  typeof value === "string" && value.length >= min && value.length <= max && value.length % 4 === 0 && B64.test(value);

// Lengths in base64 characters: a 12-byte iv is 16; a 16-byte salt 24; a sealed 32-byte key 64; a 32-byte proof 44.
const IV: [number, number] = [16, 16];
const SALT: [number, number] = [24, 24];
const SEALED_KEY: [number, number] = [64, 64];
const SEALED_AUTH: [number, number] = [80, 80]; // 44 base64 characters as text, plus the 16-byte tag
export const AUTH: [number, number] = [44, 44];

export type PasswordPart = { salt: string; iterations: number; wrappedKey: string; wrappedKeyIv: string; authSealed: string; authIv: string };
export type FullRecord = PasswordPart & { recoveryKey: string; recoveryKeyIv: string };

export const isAuth = (value: unknown): value is string => b64(value, ...AUTH);

// The parts that change with the master password; with recovery: true, the recovery seal as well.
export function readKeyRecord(body: Record<string, unknown>, recovery: true): FullRecord | string;
export function readKeyRecord(body: Record<string, unknown>, recovery: false): PasswordPart | string;
export function readKeyRecord(body: Record<string, unknown>, recovery: boolean): FullRecord | PasswordPart | string {
  const { salt, iterations, wrappedKey, wrappedKeyIv, authSealed, authIv, recoveryKey, recoveryKeyIv } = body;
  if (!b64(salt, ...SALT)) return "Bad salt";
  if (!Number.isInteger(iterations) || (iterations as number) < MIN_ITERATIONS || (iterations as number) > MAX_ITERATIONS) return `Iterations must be ${MIN_ITERATIONS} to ${MAX_ITERATIONS}`;
  if (!b64(wrappedKey, ...SEALED_KEY) || !b64(wrappedKeyIv, ...IV)) return "Bad sealed vault key";
  if (!b64(authSealed, ...SEALED_AUTH) || !b64(authIv, ...IV)) return "Bad sealed unlock proof";
  const part: PasswordPart = { salt, iterations: iterations as number, wrappedKey, wrappedKeyIv, authSealed, authIv };
  if (!recovery) return part;
  if (!b64(recoveryKey, ...SEALED_KEY) || !b64(recoveryKeyIv, ...IV)) return "Bad recovery seal";
  return { ...part, recoveryKey, recoveryKeyIv };
}

// An entry sealed in the browser (format 2): base64 ciphertext with its tag, and a 12-byte iv. 4 MB keeps a request
// under Vercel's 4.5 MB body limit.
export const MAX_SEALED_ENTRY = 4_000_000;
export function readSealedEntry(value: unknown): { ciphertext: string; iv: string } | null {
  const v = value as { ciphertext?: unknown; iv?: unknown } | null;
  return v && b64(v.ciphertext, 24, MAX_SEALED_ENTRY) && b64(v.iv, ...IV) ? { ciphertext: v.ciphertext, iv: v.iv } : null;
}
