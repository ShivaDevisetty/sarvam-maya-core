// Pure logic for invite tokens and multi-tenant access control

// The app holds 15 accounts at most, one admin and 14 members, which keeps it inside the free Vercel and Neon plans.
export const MAX_USERS = 15;
export const CAPACITY_ERROR = `Instance registration closed: Maximum capacity of ${MAX_USERS} users reached.`;
// Sign-up tries one invite allows (api/auth/register); after that it's refused, and the admin sends a new one.
export const MAX_INVITE_ATTEMPTS = 5;
export const NO_INVITE_SLOTS_ERROR = `All ${MAX_USERS} places are taken or held by pending invites. Revoke an invite or delete an inactive member first.`;

// A pending invite holds a place, so every link handed out can still be used.
// The invite code from what someone pastes on /register: the whole link the admin sent (…/register?invite=<code>) or
// just the code. null when it holds neither.
export function inviteFromText(text: string): string | null {
  const raw = text.trim();
  let code = raw;
  try { code = new URL(raw).searchParams.get("invite") ?? ""; } catch { /* not a link: the code itself */ }
  code = code.trim();
  return /^[A-Za-z0-9_-]{16,128}$/.test(code) ? code : null;
}

export const hasInviteSlot = (users: number, pendingInvites: number) => users + pendingInvites < MAX_USERS;

// The capacity pill: green up to 12 accounts, amber at 13 and 14, red when full.
export const capacityLevel = (users: number) => (users >= MAX_USERS ? "full" : users >= 13 ? "warning" : "ok");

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

