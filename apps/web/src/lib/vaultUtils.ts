// Native Vault Security Utilities
// Pure in-browser password/passphrase generator and AES-256-GCM encrypted backup engine.

export const PASSPHRASE_WORDS: readonly string[] = [
  "acoustic", "action", "active", "alpine", "anchor", "anthem", "apex", "apple", "apron", "arch",
  "arctic", "arena", "arrow", "aspect", "atlas", "atom", "audio", "aura", "aurora", "autumn",
  "beacon", "binary", "bird", "bloom", "blossom", "boulder", "breeze", "bridge", "bright", "bronze",
  "brook", "bubble", "bullet", "cabin", "cable", "cactus", "canyon", "castle", "cedar", "celestial",
  "center", "chalk", "champion", "chapter", "charge", "chart", "chimney", "circle", "citadel", "citizen",
  "cliff", "cloud", "clover", "cobalt", "coffee", "colony", "comet", "compass", "copper", "coral",
  "corner", "cosmic", "cradle", "crater", "creek", "crest", "crystal", "cube", "current", "dawn",
  "delta", "desert", "diamond", "diver", "dolphin", "dragon", "drift", "dune", "eagle", "earth",
  "echo", "eclipse", "element", "emerald", "ember", "energy", "epoch", "equator", "falcon", "feather",
  "fable", "fern", "fiber", "field", "flame", "flash", "flight", "flora", "flower", "focus",
  "forest", "forge", "fossil", "fountain", "fox", "frost", "galaxy", "garden", "garnet", "gateway",
  "geyser", "glacier", "glade", "glow", "granite", "grove", "gulf", "harbor", "haven", "hawk",
  "header", "horizon", "humming", "iceberg", "icon", "impact", "indigo", "island", "isotope", "jade",
  "jungle", "jupiter", "karma", "kayak", "kernel", "kinetic", "kite", "lagoon", "lantern", "laser",
  "launch", "lava", "leaf", "legend", "lemur", "lens", "leopard", "level", "liberty", "lichen",
  "light", "lightning", "lily", "linear", "lion", "lizard", "logic", "lotus", "lunar", "lynx",
  "magnet", "magma", "maple", "marble", "matrix", "meadow", "meteor", "metro", "mineral", "mirage",
  "monarch", "moon", "moss", "mountain", "nebula", "nectar", "neon", "nest", "network", "nexus",
  "ninja", "nitro", "north", "nova", "oasis", "ocean", "olive", "onyx", "opal", "orbit",
  "orchid", "origin", "otter", "oxygen", "pacific", "packet", "palace", "panther", "parrot", "pathway",
  "peak", "pearl", "pebble", "penguin", "petal", "phoenix", "photon", "pillar", "pilot", "pine",
  "pioneer", "pixel", "planet", "plasma", "plateau", "polar", "polaris", "prism", "pulse", "pyramid",
  "quasar", "quest", "quartz", "radar", "radiant", "rainbow", "ranger", "raptor", "raven", "reef",
  "relic", "resonance", "ridge", "river", "rocket", "ruby", "safari", "sailor", "sapphire", "saturn",
  "scalar", "scarlet", "sector", "shadow", "shimmer", "signal", "silver", "siren", "solstice", "sonic",
  "spark", "spectrum", "sphere", "spiral", "spring", "spruce", "star", "summit", "sunflower", "sunrise",
  "sunset", "super", "surge", "swift", "symphony", "tempo", "terra", "thunder", "tiger", "timber",
  "titan", "topaz", "tornado", "torrent", "trace", "trail", "tropic", "tulip", "tundra", "twilight",
  "valley", "vector", "velocity", "venture", "vessel", "vibrant", "violet", "viper", "volcano", "vortex",
  "voyage", "wave", "whisper", "willow", "winter", "wizard", "zenith", "zephyr", "zodiac"
];

export type StrengthTier = "Weak" | "Moderate" | "Strong" | "Very Strong";

export interface PasswordGeneratorOptions {
  length?: number;
  uppercase?: boolean;
  lowercase?: boolean;
  numbers?: boolean;
  symbols?: boolean;
  avoidAmbiguous?: boolean;
}

export interface PassphraseGeneratorOptions {
  wordCount?: number;
  separator?: string;
  capitalize?: boolean;
  includeNumber?: boolean;
}

export interface PasswordResult {
  value: string;
  entropy: number;
  strength: StrengthTier;
}

export interface EncryptedVaultBackup {
  version: 1;
  format: "maya-vault-backup";
  createdAt: string;
  itemCount: number;
  kdf: {
    algorithm: "PBKDF2";
    iterations: number;
    hash: "SHA-256";
    salt: string; // hex
  };
  cipher: {
    algorithm: "AES-256-GCM";
    iv: string; // hex
    authTag: string; // hex
    ciphertext: string; // hex
  };
}

// ---------------------------------------------------------------------------
// Entropy & Strength Estimation
// ---------------------------------------------------------------------------

export function calculateEntropy(password: string): { entropy: number; strength: StrengthTier } {
  if (!password) {
    return { entropy: 0, strength: "Weak" };
  }

  let poolSize = 0;
  if (/[a-z]/.test(password)) poolSize += 26;
  if (/[A-Z]/.test(password)) poolSize += 26;
  if (/[0-9]/.test(password)) poolSize += 10;
  if (/[^a-zA-Z0-9]/.test(password)) poolSize += 32;

  const pool = Math.max(poolSize, 2);
  const entropy = Math.round(password.length * Math.log2(pool));

  let strength: StrengthTier = "Weak";
  if (entropy >= 80) strength = "Very Strong";
  else if (entropy >= 60) strength = "Strong";
  else if (entropy >= 36) strength = "Moderate";

  return { entropy, strength };
}

// ---------------------------------------------------------------------------
// Hardware-Backed In-Browser Password Generator
// ---------------------------------------------------------------------------

function getRandomInt(max: number): number {
  const cryptoObj = globalThis.crypto;
  const buffer = new Uint32Array(1);
  cryptoObj.getRandomValues(buffer);
  return buffer[0] % max;
}

export function generatePassword(options: PasswordGeneratorOptions = {}): PasswordResult {
  const length = Math.max(8, Math.min(128, options.length ?? 20));
  const hasUpper = options.uppercase ?? true;
  const hasLower = options.lowercase ?? true;
  const hasNumbers = options.numbers ?? true;
  const hasSymbols = options.symbols ?? true;
  const avoidAmbiguous = options.avoidAmbiguous ?? false;

  let upperChars = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  let lowerChars = "abcdefghijkmnopqrstuvwxyz";
  let numberChars = "23456789";
  let symbolChars = "!@#$%^&*()-_=+[]{}|;:,.<>?";

  if (!avoidAmbiguous) {
    upperChars += "IO";
    lowerChars += "l";
    numberChars += "01";
  }

  const enabledSets: string[] = [];
  if (hasUpper) enabledSets.push(upperChars);
  if (hasLower) enabledSets.push(lowerChars);
  if (hasNumbers) enabledSets.push(numberChars);
  if (hasSymbols) enabledSets.push(symbolChars);

  if (enabledSets.length === 0) {
    enabledSets.push(lowerChars);
  }

  const allPool = enabledSets.join("");
  const passwordChars: string[] = [];

  // Guarantee at least one character from each selected set
  for (const set of enabledSets) {
    passwordChars.push(set[getRandomInt(set.length)]);
  }

  // Fill remaining length from combined pool
  while (passwordChars.length < length) {
    passwordChars.push(allPool[getRandomInt(allPool.length)]);
  }

  // Shuffle using Fisher-Yates with crypto random values
  for (let i = passwordChars.length - 1; i > 0; i--) {
    const j = getRandomInt(i + 1);
    const temp = passwordChars[i];
    passwordChars[i] = passwordChars[j];
    passwordChars[j] = temp;
  }

  const value = passwordChars.join("");
  const { entropy, strength } = calculateEntropy(value);

  return { value, entropy, strength };
}

// ---------------------------------------------------------------------------
// Curated Multi-Word Passphrase Generator
// ---------------------------------------------------------------------------

export function generatePassphrase(options: PassphraseGeneratorOptions = {}): PasswordResult {
  const wordCount = Math.max(3, Math.min(8, options.wordCount ?? 4));
  const separator = options.separator ?? "-";
  const capitalize = options.capitalize ?? true;
  const includeNumber = options.includeNumber ?? true;

  const chosenWords: string[] = [];
  for (let i = 0; i < wordCount; i++) {
    const word = PASSPHRASE_WORDS[getRandomInt(PASSPHRASE_WORDS.length)];
    chosenWords.push(capitalize ? word.charAt(0).toUpperCase() + word.slice(1) : word);
  }

  if (includeNumber) {
    const num = getRandomInt(100);
    chosenWords.push(num.toString());
  }

  const value = chosenWords.join(separator);
  // Calculate passphrase entropy: wordCount * log2(250) + (includeNumber ? log2(100) : 0)
  const wordEntropy = wordCount * Math.log2(PASSPHRASE_WORDS.length);
  const numEntropy = includeNumber ? Math.log2(100) : 0;
  const entropy = Math.round(wordEntropy + numEntropy);

  let strength: StrengthTier = "Weak";
  if (entropy >= 70) strength = "Very Strong";
  else if (entropy >= 50) strength = "Strong";
  else if (entropy >= 35) strength = "Moderate";

  return { value, entropy, strength };
}

// ---------------------------------------------------------------------------
// Hex / Binary Converters
// ---------------------------------------------------------------------------

export function bytesToHex(bytes: Uint8Array): string {
  let hex = "";
  for (let i = 0; i < bytes.length; i++) {
    hex += bytes[i].toString(16).padStart(2, "0");
  }
  return hex;
}

export function hexToBytes(hex: string): Uint8Array {
  const clean = hex.replace(/[^0-9a-fA-F]/g, "");
  const bytes = new Uint8Array(clean.length / 2);
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

// ---------------------------------------------------------------------------
// Encrypted Vault Backup Export (PBKDF2 + AES-256-GCM)
// ---------------------------------------------------------------------------

export async function encryptVaultBackup(
  items: unknown[],
  passphrase: string
): Promise<EncryptedVaultBackup> {
  if (!passphrase || passphrase.length < 4) {
    throw new Error("Master backup passphrase must be at least 4 characters.");
  }

  const cryptoObj = globalThis.crypto;
  const salt = new Uint8Array(16);
  const iv = new Uint8Array(12);
  cryptoObj.getRandomValues(salt);
  cryptoObj.getRandomValues(iv);

  const enc = new TextEncoder();
  const keyMaterial = await cryptoObj.subtle.importKey(
    "raw",
    enc.encode(passphrase),
    "PBKDF2",
    false,
    ["deriveKey"]
  );

  const key = await cryptoObj.subtle.deriveKey(
    {
      name: "PBKDF2",
      salt: salt as unknown as BufferSource,
      iterations: 100000,
      hash: "SHA-256",
    },
    keyMaterial,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );

  const payload = JSON.stringify({
    exportedAt: new Date().toISOString(),
    count: items.length,
    items,
  });

  const cipherBuffer = await cryptoObj.subtle.encrypt(
    { name: "AES-GCM", iv: iv as unknown as BufferSource, tagLength: 128 },
    key,
    enc.encode(payload)
  );

  const fullBytes = new Uint8Array(cipherBuffer);
  const ciphertextBytes = fullBytes.slice(0, fullBytes.length - 16);
  const authTagBytes = fullBytes.slice(fullBytes.length - 16);

  return {
    version: 1,
    format: "maya-vault-backup",
    createdAt: new Date().toISOString(),
    itemCount: items.length,
    kdf: {
      algorithm: "PBKDF2",
      iterations: 100000,
      hash: "SHA-256",
      salt: bytesToHex(salt),
    },
    cipher: {
      algorithm: "AES-256-GCM",
      iv: bytesToHex(iv),
      authTag: bytesToHex(authTagBytes),
      ciphertext: bytesToHex(ciphertextBytes),
    },
  };
}

export async function decryptVaultBackup<T = unknown>(
  backup: EncryptedVaultBackup,
  passphrase: string
): Promise<{ success: boolean; data?: T; itemCount?: number; error?: string }> {
  try {
    if (!backup || backup.format !== "maya-vault-backup") {
      return { success: false, error: "Invalid vault backup format." };
    }

    const cryptoObj = globalThis.crypto;
    const salt = hexToBytes(backup.kdf.salt);
    const iv = hexToBytes(backup.cipher.iv);
    const authTag = hexToBytes(backup.cipher.authTag);
    const ciphertext = hexToBytes(backup.cipher.ciphertext);

    const enc = new TextEncoder();
    const keyMaterial = await cryptoObj.subtle.importKey(
      "raw",
      enc.encode(passphrase),
      "PBKDF2",
      false,
      ["deriveKey"]
    );

    const key = await cryptoObj.subtle.deriveKey(
      {
        name: "PBKDF2",
        salt: salt as unknown as BufferSource,
        iterations: backup.kdf.iterations || 100000,
        hash: backup.kdf.hash || "SHA-256",
      },
      keyMaterial,
      { name: "AES-GCM", length: 256 },
      false,
      ["decrypt"]
    );

    // Recombine ciphertext and 16-byte authTag
    const combined = new Uint8Array(ciphertext.length + authTag.length);
    combined.set(ciphertext, 0);
    combined.set(authTag, ciphertext.length);

    const decryptedBuffer = await cryptoObj.subtle.decrypt(
      { name: "AES-GCM", iv: iv as unknown as BufferSource, tagLength: 128 },
      key,
      combined as unknown as BufferSource
    );

    const jsonString = new TextDecoder().decode(decryptedBuffer);
    const parsed = JSON.parse(jsonString);

    return {
      success: true,
      data: (parsed.items ?? parsed) as T,
      itemCount: parsed.count ?? (Array.isArray(parsed) ? parsed.length : 0),
    };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? "Incorrect passphrase or corrupted backup." : "Decryption failed.",
    };
  }
}

export function downloadVaultBackupFile(backup: EncryptedVaultBackup, customFilename?: string): void {
  if (typeof window === "undefined") return;

  const dateStr = new Date().toISOString().slice(0, 10);
  const filename = customFilename || `maya-vault-backup-${dateStr}.enc.json`;
  const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);

  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);

  window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

// ---------------------------------------------------------------------------
// Decrypted Item Structure & Conflict Resolution
// ---------------------------------------------------------------------------

export interface DecryptedVaultItem {
  id?: string;
  title: string;
  username?: string | null;
  category?: string;
  favorite?: boolean;
  password?: string;
  notes?: string;
  uri?: string;
  extraFields?: Record<string, unknown>;
  createdAt?: string;
  updatedAt?: string;
}

export type RestoreStrategy = "merge" | "overwrite";

export interface ImportResolutionResult {
  itemsToImport: DecryptedVaultItem[];
  duplicatesCount: number;
  newCount: number;
  totalCount: number;
}

export async function readAndDecryptVaultBackup(
  contentOrFile: string | { text: () => Promise<string> },
  passphrase: string
): Promise<{
  success: boolean;
  items?: DecryptedVaultItem[];
  itemCount?: number;
  error?: string;
}> {
  try {
    const rawText = typeof contentOrFile === "string"
      ? contentOrFile
      : await contentOrFile.text();

    if (!rawText || !rawText.trim()) {
      return { success: false, error: "Backup file is empty." };
    }

    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(rawText);
    } catch {
      return { success: false, error: "Invalid JSON file format." };
    }

    const backup = parsedJson as EncryptedVaultBackup;
    if (
      !backup ||
      backup.format !== "maya-vault-backup" ||
      backup.version !== 1 ||
      !backup.kdf?.salt ||
      !backup.cipher?.iv ||
      !backup.cipher?.authTag ||
      !backup.cipher?.ciphertext
    ) {
      return {
        success: false,
        error: "Unrecognized or corrupted vault backup structure.",
      };
    }

    const decryptResult = await decryptVaultBackup<unknown[]>(backup, passphrase);
    if (!decryptResult.success || !decryptResult.data) {
      return {
        success: false,
        error: decryptResult.error || "Failed to decrypt backup.",
      };
    }

    const rawList = Array.isArray(decryptResult.data) ? decryptResult.data : [];
    const normalizedItems: DecryptedVaultItem[] = [];

    for (const raw of rawList) {
      if (!raw || typeof raw !== "object") continue;
      const r = raw as Record<string, unknown>;
      const title = String(r.title || r.name || r.service || "").trim();
      if (!title) continue;

      normalizedItems.push({
        id: typeof r.id === "string" ? r.id : undefined,
        title,
        username: r.username !== undefined && r.username !== null ? String(r.username).trim() : null,
        password: typeof r.password === "string" ? r.password : "",
        notes: typeof r.notes === "string" ? r.notes : "",
        uri: typeof r.uri === "string" ? r.uri : typeof r.url === "string" ? r.url : "",
        category: typeof r.category === "string" && r.category ? r.category : "Logins",
        favorite: Boolean(r.favorite),
        extraFields: typeof r.extraFields === "object" && r.extraFields ? (r.extraFields as Record<string, unknown>) : undefined,
        createdAt: typeof r.createdAt === "string" ? r.createdAt : undefined,
        updatedAt: typeof r.updatedAt === "string" ? r.updatedAt : undefined,
      });
    }

    return {
      success: true,
      items: normalizedItems,
      itemCount: normalizedItems.length,
    };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Error reading backup file.",
    };
  }
}

export function resolveVaultImportConflicts(
  importedItems: DecryptedVaultItem[],
  existingItems: { title?: string; name?: string; username?: string | null }[],
  strategy: RestoreStrategy
): ImportResolutionResult {
  const existingSet = new Set<string>();
  for (const ex of existingItems) {
    const title = String(ex.title || ex.name || "").trim().toLowerCase();
    const username = (ex.username || "").trim().toLowerCase();
    existingSet.add(`${title}:::${username}`);
  }

  const seenInImport = new Set<string>();
  const itemsToImport: DecryptedVaultItem[] = [];
  let duplicatesCount = 0;
  let newCount = 0;

  for (const item of importedItems) {
    const titleKey = item.title.trim().toLowerCase();
    const userKey = (item.username || "").trim().toLowerCase();
    const compositeKey = `${titleKey}:::${userKey}`;

    const isDuplicate = existingSet.has(compositeKey);

    if (isDuplicate) {
      duplicatesCount++;
      if (strategy === "overwrite") {
        if (!seenInImport.has(compositeKey)) {
          seenInImport.add(compositeKey);
          itemsToImport.push(item);
        } else {
          const idx = itemsToImport.findIndex(
            (it) => it.title.trim().toLowerCase() === titleKey && (it.username || "").trim().toLowerCase() === userKey
          );
          if (idx !== -1) itemsToImport[idx] = item;
        }
      }
    } else {
      newCount++;
      if (!seenInImport.has(compositeKey)) {
        seenInImport.add(compositeKey);
        itemsToImport.push(item);
      } else {
        const idx = itemsToImport.findIndex(
          (it) => it.title.trim().toLowerCase() === titleKey && (it.username || "").trim().toLowerCase() === userKey
        );
        if (idx !== -1) itemsToImport[idx] = item;
      }
    }
  }

  return {
    itemsToImport,
    duplicatesCount,
    newCount,
    totalCount: importedItems.length,
  };
}

// ---------------------------------------------------------------------------
// K-Anonymity Password Breach Auditor (HaveIBeenPwned range API)
// ---------------------------------------------------------------------------

export interface BreachAuditResult {
  breached: boolean;
  count: number;
  hashPrefix: string;
}

/**
 * Computes SHA-1 hash of a string using WebCrypto (browser) or Node crypto.
 */
export async function sha1Hex(input: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(input);

  let subtle: SubtleCrypto;
  if (typeof window !== "undefined" && window.crypto?.subtle) {
    subtle = window.crypto.subtle;
  } else {
    // Node.js environment
    const nodeCrypto = await import("crypto");
    subtle = (nodeCrypto.webcrypto as unknown as { subtle: SubtleCrypto }).subtle;
  }

  const hashBuf = await subtle.digest("SHA-1", data);
  const arr = new Uint8Array(hashBuf);
  let hex = "";
  for (let i = 0; i < arr.length; i++) {
    hex += arr[i].toString(16).padStart(2, "0");
  }
  return hex.toUpperCase();
}

/**
 * Checks if a password has appeared in public data breaches using k-anonymity.
 * Only the first 5 characters of the SHA-1 hash are sent to the HIBP range API.
 * The password itself NEVER leaves the client.
 */
export async function checkPasswordBreach(password: string): Promise<BreachAuditResult> {
  if (!password || password.length === 0) {
    return { breached: false, count: 0, hashPrefix: "" };
  }

  try {
    const hash = await sha1Hex(password);
    const prefix = hash.slice(0, 5);
    const suffix = hash.slice(5);

    const res = await fetch(`https://api.pwnedpasswords.com/range/${prefix}`, {
      method: "GET",
      headers: {
        "Add-Padding": "true",
      },
    });

    if (!res.ok) {
      return { breached: false, count: 0, hashPrefix: prefix };
    }

    const text = await res.text();
    const lines = text.split("\n");

    for (const line of lines) {
      const parts = line.trim().split(":");
      if (parts[0] && parts[0].toUpperCase() === suffix) {
        const count = parseInt(parts[1], 10) || 0;
        return {
          breached: count > 0,
          count,
          hashPrefix: prefix,
        };
      }
    }

    return { breached: false, count: 0, hashPrefix: prefix };
  } catch {
    // Fail safely on network errors / offline / adblockers
    return { breached: false, count: 0, hashPrefix: "" };
  }
}


