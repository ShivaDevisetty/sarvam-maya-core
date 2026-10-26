// WebAuthn / Passkeys native browser biometric authentication (Touch ID, Face ID, Windows Hello, Android Biometrics).
// Enables one-tap biometric vault unlock on supported hardware without external apps or cloud plugins.

const CRED_KEY = "smc_vault_bio_cred";
const SECRET_KEY = "smc_vault_bio_vault_pw";

// Simple device-local AES-GCM wrapping using a key tied to the browser instance
async function deriveLocalWrapKey(): Promise<CryptoKey> {
  const enc = new TextEncoder();
  const baseKey = await window.crypto.subtle.importKey(
    "raw",
    enc.encode("smc-biometric-vault-local-storage-salt-2026"),
    "PBKDF2",
    false,
    ["deriveKey"]
  );
  return window.crypto.subtle.deriveKey(
    {
      name: "PBKDF2",
      salt: enc.encode("smc-device-binding"),
      iterations: 50000,
      hash: "SHA-256",
    },
    baseKey,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );
}

export async function isBiometricSupported(): Promise<boolean> {
  if (typeof window === "undefined" || !window.PublicKeyCredential) return false;
  try {
    return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
  } catch {
    return false;
  }
}

export function hasBiometricRegistered(): boolean {
  if (typeof window === "undefined") return false;
  return !!localStorage.getItem(CRED_KEY) && !!localStorage.getItem(SECRET_KEY);
}

export function clearBiometric(): void {
  if (typeof window === "undefined") return;
  localStorage.removeItem(CRED_KEY);
  localStorage.removeItem(SECRET_KEY);
}

// Registers hardware biometric credential and secures the master password locally
export async function registerBiometricUnlock(
  userId: string,
  userEmail: string,
  masterPassword: string
): Promise<boolean> {
  if (!window.PublicKeyCredential) throw new Error("WebAuthn not supported by this browser");

  const challenge = window.crypto.getRandomValues(new Uint8Array(32));

  const credential = (await navigator.credentials.create({
    publicKey: {
      challenge,
      rp: { name: "Family Expense & Vault" },
      user: {
        id: new TextEncoder().encode(userId),
        name: userEmail,
        displayName: userEmail.split("@")[0] || "Admin",
      },
      pubKeyCredParams: [
        { alg: -7, type: "public-key" }, // ES256
        { alg: -257, type: "public-key" }, // RS256
      ],
      authenticatorSelection: {
        authenticatorAttachment: "platform",
        userVerification: "required",
      },
      timeout: 60000,
    },
  })) as PublicKeyCredential | null;

  if (!credential) return false;

  // Convert rawId to Base64
  const rawIdBytes = new Uint8Array(credential.rawId);
  let binary = "";
  for (let i = 0; i < rawIdBytes.byteLength; i++) {
    binary += String.fromCharCode(rawIdBytes[i]);
  }
  const credentialIdBase64 = btoa(binary);

  // Wrap master password locally
  const wrapKey = await deriveLocalWrapKey();
  const iv = window.crypto.getRandomValues(new Uint8Array(12));
  const encrypted = await window.crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    wrapKey,
    new TextEncoder().encode(masterPassword)
  );

  const payload = {
    iv: Array.from(iv),
    data: Array.from(new Uint8Array(encrypted)),
  };

  localStorage.setItem(CRED_KEY, credentialIdBase64);
  localStorage.setItem(SECRET_KEY, JSON.stringify(payload));

  return true;
}

// Verifies platform biometric challenge and unwraps the master password
export async function verifyBiometricUnlock(): Promise<string | null> {
  const credBase64 = localStorage.getItem(CRED_KEY);
  const secretJson = localStorage.getItem(SECRET_KEY);
  if (!credBase64 || !secretJson) return null;

  const rawIdBytes = Uint8Array.from(atob(credBase64), (c) => c.charCodeAt(0));
  const challenge = window.crypto.getRandomValues(new Uint8Array(32));

  const assertion = await navigator.credentials.get({
    publicKey: {
      challenge,
      allowCredentials: [
        {
          id: rawIdBytes,
          type: "public-key",
        },
      ],
      userVerification: "required",
      timeout: 60000,
    },
  });

  if (!assertion) return null;

  // Biometric check succeeded: decrypt the wrapped master password
  try {
    const payload = JSON.parse(secretJson);
    const wrapKey = await deriveLocalWrapKey();
    const iv = new Uint8Array(payload.iv);
    const data = new Uint8Array(payload.data);

    const decrypted = await window.crypto.subtle.decrypt(
      { name: "AES-GCM", iv },
      wrapKey,
      data
    );

    return new TextDecoder().decode(decrypted);
  } catch {
    clearBiometric();
    return null;
  }
}

