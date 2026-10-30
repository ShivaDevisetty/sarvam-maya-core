// WebAuthn / Passkeys biometric vault unlock (Touch ID, Face ID, Windows Hello, Android Biometrics).
// The master password is wrapped with a key only the authenticator can produce (the WebAuthn PRF extension), after a
// biometric check. Nothing in the browser can unwrap it alone, so a device without PRF doesn't get biometric unlock.

const CRED_KEY = "smc_vault_bio_cred";
const SECRET_KEY = "smc_vault_bio_wrapped";
const LEGACY_SECRET_KEY = "smc_vault_bio_vault_pw"; // wrapped with a fixed key in the code, so it protected nothing

type PrfOutputs = { enabled?: boolean; results?: { first?: BufferSource } };
const prfOf = (credential: PublicKeyCredential) =>
  (credential.getClientExtensionResults() as { prf?: PrfOutputs }).prf;
const toBase64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));
const fromBase64 = (text: string) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0));

// AES-256-GCM key from the authenticator's PRF output.
export async function wrapKeyFrom(prfOutput: BufferSource): Promise<CryptoKey> {
  const base = await window.crypto.subtle.importKey("raw", prfOutput, "HKDF", false, ["deriveKey"]);
  return window.crypto.subtle.deriveKey(
    { name: "HKDF", hash: "SHA-256", salt: new Uint8Array(32), info: new TextEncoder().encode("smc-vault-biometric-unlock") },
    base,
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
  try {
    localStorage.removeItem(LEGACY_SECRET_KEY);
    return !!localStorage.getItem(CRED_KEY) && !!localStorage.getItem(SECRET_KEY);
  } catch {
    return false;
  }
}

export function clearBiometric(): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(CRED_KEY);
    localStorage.removeItem(SECRET_KEY);
    localStorage.removeItem(LEGACY_SECRET_KEY);
  } catch {
    // Ignore storage errors
  }
}

// One biometric check that returns the authenticator's PRF output for this credential and salt.
async function prfOutput(credentialId: BufferSource, salt: BufferSource): Promise<BufferSource | undefined> {
  const assertion = (await navigator.credentials.get({
    publicKey: {
      challenge: window.crypto.getRandomValues(new Uint8Array(32)),
      allowCredentials: [{ id: credentialId, type: "public-key" }],
      userVerification: "required",
      timeout: 60000,
      extensions: { prf: { eval: { first: salt } } } as AuthenticationExtensionsClientInputs,
    },
  })) as PublicKeyCredential | null;
  return assertion ? prfOf(assertion)?.results?.first : undefined;
}

// Registers a platform credential and wraps the master password with its PRF key
export async function registerBiometricUnlock(
  userId: string,
  userEmail: string,
  masterPassword: string
): Promise<boolean> {
  if (typeof window === "undefined" || !window.PublicKeyCredential) {
    throw new Error("WebAuthn not supported by this browser");
  }

  const salt = window.crypto.getRandomValues(new Uint8Array(32));
  const credential = (await navigator.credentials.create({
    publicKey: {
      challenge: window.crypto.getRandomValues(new Uint8Array(32)),
      rp: { name: "Sarvam Maya Core Vault" },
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
      extensions: { prf: { eval: { first: salt } } } as AuthenticationExtensionsClientInputs,
    },
  })) as PublicKeyCredential | null;

  if (!credential) return false;

  const credentialId = new Uint8Array(credential.rawId);
  // Some authenticators return the PRF output while registering; the rest need a first sign-in for it.
  const output = prfOf(credential)?.results?.first ?? (await prfOutput(credentialId, salt));
  if (!output) throw new Error("This device can't protect a password with biometrics. Use your master password here.");

  const iv = window.crypto.getRandomValues(new Uint8Array(12));
  const encrypted = await window.crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    await wrapKeyFrom(output),
    new TextEncoder().encode(masterPassword)
  );

  localStorage.setItem(CRED_KEY, toBase64(credentialId));
  localStorage.setItem(SECRET_KEY, JSON.stringify({ salt: toBase64(salt), iv: toBase64(iv), data: toBase64(new Uint8Array(encrypted)) }));
  return true;
}

// Runs the biometric check and unwraps the master password with the key it releases
export async function verifyBiometricUnlock(): Promise<string | null> {
  if (typeof window === "undefined" || !window.PublicKeyCredential) return null;

  const credBase64 = localStorage.getItem(CRED_KEY);
  const secretJson = localStorage.getItem(SECRET_KEY);
  if (!credBase64 || !secretJson) return null;

  const payload = JSON.parse(secretJson) as { salt: string; iv: string; data: string };
  const output = await prfOutput(fromBase64(credBase64), fromBase64(payload.salt));
  if (!output) return null;

  try {
    const decrypted = await window.crypto.subtle.decrypt(
      { name: "AES-GCM", iv: fromBase64(payload.iv) },
      await wrapKeyFrom(output),
      fromBase64(payload.data)
    );
    return new TextDecoder().decode(decrypted);
  } catch {
    clearBiometric();
    return null;
  }
}
