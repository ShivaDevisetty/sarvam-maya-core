// Client-side WebCrypto AES-GCM encryption & PBKDF2 key derivation.
// Plaintext secrets never leave browser memory; only ciphertext blobs are sent to or retrieved from Neon Postgres.

const SALT_STRING = "sarvam-maya-vault-v1-salt";
let inMemoryKey: CryptoKey | null = null;

// Derives a 256-bit AES-GCM key from the master password using PBKDF2-SHA256
export async function deriveMasterKey(password: string, saltStr = SALT_STRING): Promise<CryptoKey> {
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    enc.encode(password),
    { name: "PBKDF2" },
    false,
    ["deriveKey"]
  );

  return crypto.subtle.deriveKey(
    {
      name: "PBKDF2",
      salt: enc.encode(saltStr),
      iterations: 100_000,
      hash: "SHA-256",
    },
    keyMaterial,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );
}

export function setMasterKey(key: CryptoKey | null) {
  inMemoryKey = key;
}

export function getMasterKey(): CryptoKey | null {
  return inMemoryKey;
}

export function hasMasterKey(): boolean {
  return inMemoryKey !== null;
}

export function clearMasterKey() {
  inMemoryKey = null;
}

function bufferToBase64(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let binary = "";
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToBuffer(b64: string): ArrayBuffer {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

export async function encryptData(key: CryptoKey, data: unknown): Promise<{ ciphertext: string; iv: string }> {
  const enc = new TextEncoder();
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const plaintext = enc.encode(typeof data === "string" ? data : JSON.stringify(data));

  const encrypted = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    plaintext
  );

  return {
    ciphertext: bufferToBase64(encrypted),
    iv: bufferToBase64(iv.buffer),
  };
}

export async function decryptData<T = unknown>(key: CryptoKey, ciphertext: string, iv: string): Promise<T> {
  const dec = new TextDecoder();
  const ivBuffer = base64ToBuffer(iv);
  const dataBuffer = base64ToBuffer(ciphertext);

  const decrypted = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: new Uint8Array(ivBuffer) },
    key,
    dataBuffer
  );

  const str = dec.decode(decrypted);
  try {
    return JSON.parse(str) as T;
  } catch {
    return str as unknown as T;
  }
}

