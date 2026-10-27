// Pure logic for invite tokens and multi-tenant access control

export interface ValidateInviteResult {
  valid: boolean;
  error?: string;
}

export function validateInviteTokenState(token: {
  token: string;
  expiresAt: Date | string;
  usedAt: Date | string | null;
  role: "ADMIN" | "MEMBER";
}): ValidateInviteResult {
  if (token.usedAt) {
    return { valid: false, error: "This 1-time invite token has already been claimed." };
  }

  const expiry = new Date(token.expiresAt);
  if (new Date() > expiry) {
    return { valid: false, error: "This invite token has expired. Please ask an administrator for a fresh invite link." };
  }

  return { valid: true };
}

