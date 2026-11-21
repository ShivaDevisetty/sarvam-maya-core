// Browser-side Vault encryption (ADR 0014). Entries are sealed in the browser with a random 256-bit vault key; the
// server stores only sealed values and never sees the master password, the recovery key or the vault key.
//   master password --PBKDF2-SHA256 (salt, iterations)--> 256 bits --HKDF--> kek  (seals the vault key)
//                                                                     \--HKDF--> auth (the unlock proof; the server
//                                                                                keeps bcrypt(auth), never the bits)
//   recovery key (160 random bits, shown once) --HKDF--> a second seal of the vault key
//   passkey PRF output (lib/webauthnVault.ts) --HKDF--> a seal of { vault key, auth } kept on that device
// authSealed is auth sealed with the vault key, so the recovery key or a passkey can recover the unlock proof.
// Works with WebCrypto in the browser and in Node 20 (check:vault). No "@/" imports.

const subtle = () => globalThis.crypto.subtle;
const encoder = new TextEncoder();
const decoder = new TextDecoder();

// OWASP's 2023 figure for PBKDF2-SHA256. The server refuses fewer (lib/vault/keyRecord.ts).
export const KDF_ITERATIONS = 600_000;

export function toB64(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
}
export const fromB64 = (text: string) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0));
export const randomBytes = (n: number) => globalThis.crypto.getRandomValues(new Uint8Array(n));

async function hkdf(input: Uint8Array, info: string): Promise<Uint8Array> {
  const base = await subtle().importKey("raw", input as BufferSource, "HKDF", false, ["deriveBits"]);
  return new Uint8Array(await subtle().deriveBits({ name: "HKDF", hash: "SHA-256", salt: new Uint8Array(32), info: encoder.encode(info) }, base, 256));
}

const aesKey = (raw: Uint8Array) => subtle().importKey("raw", raw as BufferSource, "AES-GCM", false, ["encrypt", "decrypt"]);

export type Sealed = { ciphertext: string; iv: string };

export async function seal(key: Uint8Array, data: Uint8Array): Promise<Sealed> {
  const iv = randomBytes(12);
  const ct = new Uint8Array(await subtle().encrypt({ name: "AES-GCM", iv: iv as BufferSource }, await aesKey(key), data as BufferSource));
  return { ciphertext: toB64(ct), iv: toB64(iv) };
}

// Throws when the key is wrong or the data was changed (AES-GCM checks both).
export async function open(key: Uint8Array, sealed: Sealed): Promise<Uint8Array> {
  return new Uint8Array(await subtle().decrypt({ name: "AES-GCM", iv: fromB64(sealed.iv) as BufferSource }, await aesKey(key), fromB64(sealed.ciphertext) as BufferSource));
}

export async function fromMasterPassword(password: string, salt: string, iterations: number) {
  const base = await subtle().importKey("raw", encoder.encode(password.normalize("NFKC")), "PBKDF2", false, ["deriveBits"]);
  const bits = new Uint8Array(await subtle().deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: fromB64(salt) as BufferSource, iterations }, base, 256));
  return { kek: await hkdf(bits, "sarvix-vault-kek"), auth: toB64(await hkdf(bits, "sarvix-vault-auth")) };
}

// The recovery key: 20 random bytes as 32 characters of base32 without look-alikes (no 0/O, 1/I), in groups of four.
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export function formatRecoveryKey(bytes: Uint8Array): string {
  let bits = "";
  for (const b of bytes) bits += b.toString(2).padStart(8, "0");
  const chars = bits.match(/.{5}/g)!.map((chunk) => ALPHABET[parseInt(chunk, 2)]);
  return chars.join("").match(/.{4}/g)!.join("-");
}
export function parseRecoveryKey(text: string): Uint8Array | null {
  const chars = text.toUpperCase().replace(/[\s-]/g, "").replace(/O/g, "0").replace(/I/g, "1");
  if (chars.length !== 32 || [...chars].some((c) => !ALPHABET.includes(c))) return null;
  const bits = [...chars].map((c) => ALPHABET.indexOf(c).toString(2).padStart(5, "0")).join("");
  return Uint8Array.from(bits.match(/.{8}/g)!, (byte) => parseInt(byte, 2));
}
const recoveryKek = (bytes: Uint8Array) => hkdf(bytes, "sarvix-vault-recovery");
export const passkeyKek = (prfOutput: Uint8Array) => hkdf(prfOutput, "sarvix-vault-passkey");

// The vault PIN (ADR 0025): four digits that open the vault on one device. PBKDF2 over the PIN and this device's own
// salt (kept only on the device) gives pinKey. Its proof goes to the server, which keeps bcrypt(proof), counts tries and
// only then releases its share; pinKey and the share together seal the device secret (the vault key and the unlock
// proof). A copy of the database lacks the device's salt and sealed secret; the device lacks the server's share.
export const PIN_ITERATIONS = 310_000;
export const PIN_LENGTH = 4;
export const isPin = (pin: string) => new RegExp(`^\\d{${PIN_LENGTH}}$`).test(pin);
export async function fromPin(pin: string, salt: string) {
  const base = await subtle().importKey("raw", encoder.encode(pin), "PBKDF2", false, ["deriveBits"]);
  const pinKey = new Uint8Array(await subtle().deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: fromB64(salt) as BufferSource, iterations: PIN_ITERATIONS }, base, 256));
  return { pinKey, proof: toB64(await hkdf(pinKey, "sarvix-vault-pin-proof")) };
}
export function pinKek(pinKey: Uint8Array, share: Uint8Array) {
  const both = new Uint8Array(pinKey.length + share.length);
  both.set(pinKey);
  both.set(share, pinKey.length);
  return hkdf(both, "sarvix-vault-pin-seal");
}

// What the server stores (vault_keys), all base64.
export type KeyRecord = {
  salt: string; iterations: number; wrappedKey: string; wrappedKeyIv: string;
  recoveryKey: string; recoveryKeyIv: string; authSealed: string; authIv: string;
};

// Seals the vault key with a new master password: the parts of the record that change with it.
async function passwordPart(vaultKey: Uint8Array, password: string, iterations: number) {
  const salt = toB64(randomBytes(16));
  const { kek, auth } = await fromMasterPassword(password, salt, iterations);
  const wrapped = await seal(kek, vaultKey);
  const authSealed = await seal(vaultKey, encoder.encode(auth));
  return { auth, part: { salt, iterations, wrappedKey: wrapped.ciphertext, wrappedKeyIv: wrapped.iv, authSealed: authSealed.ciphertext, authIv: authSealed.iv } };
}

// A new vault: a random vault key sealed with the master password and with a new recovery key (shown once).
export async function createKeyring(password: string, iterations = KDF_ITERATIONS) {
  const vaultKey = randomBytes(32);
  const recoveryBytes = randomBytes(20);
  const { auth, part } = await passwordPart(vaultKey, password, iterations);
  const recovery = await seal(await recoveryKek(recoveryBytes), vaultKey);
  const record: KeyRecord = { ...part, recoveryKey: recovery.ciphertext, recoveryKeyIv: recovery.iv };
  return { record, auth, vaultKey, recoveryKey: formatRecoveryKey(recoveryBytes) };
}

// A new master password for the same vault key; the recovery key stays as it was.
export const changeMasterPassword = (vaultKey: Uint8Array, password: string, iterations = KDF_ITERATIONS) => passwordPart(vaultKey, password, iterations);

// Throws on a wrong master password.
export async function unlockWithPassword(record: KeyRecord, password: string) {
  const { kek, auth } = await fromMasterPassword(password, record.salt, record.iterations);
  const vaultKey = await open(kek, { ciphertext: record.wrappedKey, iv: record.wrappedKeyIv });
  return { vaultKey, auth };
}

// The vault key and the current unlock proof from the recovery key; throws when it's wrong.
export async function unlockWithRecovery(record: KeyRecord, recoveryText: string) {
  const bytes = parseRecoveryKey(recoveryText);
  if (!bytes) throw new Error("That isn't a recovery key: 32 letters and digits, in groups of four.");
  const vaultKey = await open(await recoveryKek(bytes), { ciphertext: record.recoveryKey, iv: record.recoveryKeyIv });
  const auth = decoder.decode(await open(vaultKey, { ciphertext: record.authSealed, iv: record.authIv }));
  return { vaultKey, auth };
}

export const sealEntry = (vaultKey: Uint8Array, payload: unknown) => seal(vaultKey, encoder.encode(JSON.stringify(payload)));
export async function openEntry<T>(vaultKey: Uint8Array, sealed: Sealed): Promise<T> {
  return JSON.parse(decoder.decode(await open(vaultKey, sealed))) as T;
}

// The unlocked vault key lives in this tab's memory only; locking or reloading drops it.
let held: Uint8Array | null = null;
export const setVaultKey = (key: Uint8Array | null) => { held = key; };
export const getVaultKey = () => held;

// Master-password rules: 14 characters or more, not a common password or phrase, not one repeated character or a run.
export const MIN_MASTER_LENGTH = 14;
const COMMON = [
  "password", "passw0rd", "qwerty", "letmein", "welcome", "iloveyou", "admin", "login", "master", "monkey", "dragon",
  "sunshine", "princess", "football", "baseball", "superman", "batman", "trustno1", "abc123", "123456", "1234567890",
  "qwertyuiop", "asdfghjkl", "zxcvbnm", "starwars", "whatever", "shadow", "michael", "jennifer", "secret", "vault",
  "changeme", "default", "india", "cricket", "sarvix", "sarvam", "maya", "dashboard",
];
export function masterPasswordProblem(password: string, avoid: string[] = []): string | null {
  if (password.length < MIN_MASTER_LENGTH) return `Use at least ${MIN_MASTER_LENGTH} characters.`;
  const plain = password.toLowerCase().replace(/[^a-z0-9]/g, "").replace(/[0-9]+$/, "");
  const words = [...COMMON, ...avoid.map((w) => w.toLowerCase().replace(/[^a-z0-9]/g, "")).filter((w) => w.length >= 3)];
  if (new Set(password).size < 6) return "Use more different characters.";
  if (/(.)\1{3,}/.test(password)) return "Avoid repeating one character.";
  if (words.some((w) => plain === w || plain === w.repeat(Math.max(1, Math.round(plain.length / w.length))))) return "That's a common password. Choose something only you would know.";
  const stripped = words.reduce((rest, w) => rest.split(w).join(""), plain);
  if (stripped.length < 6) return "That's mostly common words or your own name. Add words only you would pick.";
  return null;
}
