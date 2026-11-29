// npm run check:origin: the cross-site refusal in front of the API (lib/originGuard.ts, middleware.ts).
import assert from "node:assert/strict";
import { refusesCrossSite } from "./originGuard";

// A browser on another site trying to change something: refused, whatever the method's case.
for (const method of ["POST", "PUT", "PATCH", "DELETE", "post"]) assert.equal(refusesCrossSite(method, "/api/notes", "cross-site"), true, method);
assert.equal(refusesCrossSite("POST", "/api/auth/callback/credentials", "cross-site"), true);

// Reading, our own pages, and clients that don't send the header: allowed.
assert.equal(refusesCrossSite("GET", "/api/notes", "cross-site"), false);
assert.equal(refusesCrossSite("HEAD", "/api/notes", "cross-site"), false);
assert.equal(refusesCrossSite("OPTIONS", "/api/notes", "cross-site"), false);
assert.equal(refusesCrossSite("POST", "/api/notes", "same-origin"), false);
assert.equal(refusesCrossSite("POST", "/api/notes", "same-site"), true); // a sibling subdomain on a custom domain
assert.equal(refusesCrossSite("POST", "/api/notes", "none"), false); // typed into the address bar or a bookmark
assert.equal(refusesCrossSite("POST", "/api/notes", null), false); // Flutter, the cron, curl
assert.equal(refusesCrossSite("POST", "/api/cron/daily-runner", null), false);

// Pages are never refused here (their own forms post to /api).
assert.equal(refusesCrossSite("POST", "/settings", "cross-site"), false);

console.log("origin: all checks pass");
