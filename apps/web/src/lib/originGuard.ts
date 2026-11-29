// A second line against cross-site request forgery, behind the session cookie's SameSite=Lax (NextAuth's default):
// a request that changes something under /api and that the browser marks as coming from anywhere but this site
// (Sec-Fetch-Site: cross-site or same-site; same-site would be a sibling subdomain on a future custom domain) is
// refused before any route runs (middleware.ts). Our own pages send same-origin; a bookmark or typed address sends
// none; clients that send no such header (the Flutter app, GitHub's cron calls, curl) are untouched. No @/ imports:
// originGuard.check.ts runs under plain ts-node.
const CHANGES = new Set(["POST", "PUT", "PATCH", "DELETE"]);
const OWN = new Set(["same-origin", "none"]);

export function refusesCrossSite(method: string, pathname: string, secFetchSite: string | null): boolean {
  return pathname.startsWith("/api/") && CHANGES.has(method.toUpperCase()) && secFetchSite !== null && !OWN.has(secFetchSite);
}
