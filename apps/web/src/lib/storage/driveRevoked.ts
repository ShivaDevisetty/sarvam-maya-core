// Google refused an account's saved Drive grant: the user removed the app at myaccount.google.com/permissions, or Google
// expired it, so the token refresh in googleDrive.ts fails with 400 (invalid_grant) or 401. Deleting a member treats it
// like a disconnected Drive: the files stay in their own Drive (ADR 0011) and the records go. No @/ imports, so
// check:storage can test it.
export const driveAccessRevoked = (e: unknown) =>
  e instanceof Error && [400, 401].includes((e as { status?: number }).status ?? 0) && e.message.startsWith("Google sign-in failed");
