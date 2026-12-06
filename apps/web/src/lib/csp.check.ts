// npm run check:csp: the Content-Security-Policy lets no inline script run without this request's nonce (lib/csp.ts).
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { contentPolicy, newNonce, NONCE_HEADER } from "./csp";

const directive = (policy: string, name: string) => policy.split("; ").find((d) => d.startsWith(`${name} `)) ?? "";
const page = contentPolicy("abc123=="), plain = contentPolicy();
assert.equal(directive(page, "script-src"), "script-src 'self' 'wasm-unsafe-eval' 'nonce-abc123=='");
assert.equal(directive(plain, "script-src"), "script-src 'self' 'wasm-unsafe-eval'");
for (const policy of [page, plain]) {
  assert.doesNotMatch(directive(policy, "script-src"), /unsafe-inline|'unsafe-eval'|\*|https?:|data:|blob:/);
  for (const part of ["default-src 'self'", "object-src 'none'", "base-uri 'self'", "form-action 'self'", "frame-ancestors 'self'"]) assert.ok(policy.split("; ").includes(part), part);
}
// The form Next reads the nonce back in (get-script-nonce-from-header.js), and never the same one twice.
const nonces = new Set(Array.from({ length: 500 }, newNonce));
assert.equal(nonces.size, 500);
for (const nonce of nonces) { assert.match(nonce, /^[A-Za-z0-9+/]+={0,2}$/); assert.ok(atob(nonce).length >= 16, "128 bits or more"); }

// The middleware sets it on the request (Next stamps its own scripts with it) and on the answer; every page is rendered
// per request (the root layout reads the header), since a prerendered page would carry no nonce and run nothing.
const root = join(__dirname, "../..");
const read = (path: string) => readFileSync(join(root, path), "utf8");
const middleware = read("src/middleware.ts");
assert.match(middleware, /headers\.set\(NONCE_HEADER, nonce\)/);
assert.match(middleware, /headers\.set\("Content-Security-Policy", policy\)/);
assert.match(middleware, /response\.headers\.set\("Content-Security-Policy", policy\)/);
assert.match(read("src/app/layout.tsx"), /\(await headers\(\)\)\.get\(NONCE_HEADER\)/);
assert.equal(NONCE_HEADER, "x-nonce");
// Two policies on one page would both apply, and the one without the nonce would stop every inline script: next.config
// sends its own only where the middleware doesn't.
assert.match(read("next.config.js"), /source: "\/:dir\(api\|_next\|category-icons\|category-packs\|icons\)\/:path\*"/);
assert.match(middleware, /\(\?!_next\/\|category-icons\/\|category-packs\/\|icons\/\)/, "the middleware skips exactly the paths next.config covers");
assert.equal((read("next.config.js").match(/key: "Content-Security-Policy"/g) ?? []).length, 1);

// Every inline script in the app carries the nonce, and the pages served as plain files have none.
const files = (dir: string): string[] => readdirSync(join(root, dir), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(`${dir}/${e.name}`) : [`${dir}/${e.name}`]));
for (const file of files("src").filter((f) => f.endsWith(".tsx"))) {
  for (const tag of read(file).match(/<[sS]cript[\s>][^]*?>/g) ?? []) assert.match(tag, /nonce=\{nonce\}/, `${file}: ${tag}`);
}
for (const file of files("public").filter((f) => f.endsWith(".html"))) {
  assert.doesNotMatch(read(file), /<script(?![^>]*\ssrc=)[\s>]|\son\w+\s*=|javascript:/i, `${file}: an inline script or handler`);
}
console.log("csp: all checks pass");
