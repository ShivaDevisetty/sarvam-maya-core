// There must always be at least one working admin. Any action that would disable, delete or lock out an account
// asks this first: true when at least one admin is left after removing `removed` of `adminsNow`.
export function leavesAnAdmin(adminsNow: number, removed: number) {
  return adminsNow - removed >= 1;
}

// Login rate limit (lib/auth.ts): refused once one email has 5 failed sign-ins, or one IP address 20, in the window.
export const tooManyAttempts = (byEmail: number, byIp: number) => byEmail >= 5 || byIp >= 20;

// The pages an invited member can use; every other route's API refuses them.
const MEMBER_ROUTES = ["/expenses", "/fitness"];
export const MEMBER_HOME = MEMBER_ROUTES[0];
export const memberCanOpen = (pathname: string) => MEMBER_ROUTES.some((route) => pathname === route || pathname.startsWith(`${route}/`));
