// Content-Security-Policy (docs/security.md): where the browser may load scripts, styles, images, frames and data from
// (the list is data/csp.json, which next.config.js reads too). Enforced since 2026-11-28 (P1-1), and since P1-2 an inline
// script runs only with the nonce made for that one page load (src/middleware.ts): Next stamps its own inline scripts
// with it, and the palette and splash scripts in the layouts carry it.
// e2e/csp.spec.ts loads each top-level page in CI and fails on any violation; code that loads only after a click
// (previews, OCR) was checked by reading it. Relative imports only (check:csp).
//   script-src   wasm: receipt OCR (Tesseract, served from this site)
//   style-src    Framer Motion and Next set inline styles
//   img-src      Trips maps (Leaflet + OpenStreetMap tiles)
//   font-src     next/font serves the brand fonts from this site
//   connect-src  uploads go from the browser straight to the account's Drive; the password meter checks Have I Been
//                Pwned (k-anonymity)
//   frame-src    PDF previews, the Vault's backup-codes viewer
import sources from "../data/csp.json";

// The request header that carries the nonce to the layouts; the middleware overwrites one a browser sends.
export const NONCE_HEADER = "x-nonce";
export const newNonce = () => btoa(crypto.randomUUID());

export const contentPolicy = (nonce?: string) =>
  Object.entries(sources).map(([name, value]) => `${name} ${value}${nonce && name === "script-src" ? ` 'nonce-${nonce}'` : ""}`).join("; ");
