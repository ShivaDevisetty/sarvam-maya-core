const fs = require("fs");
// On Windows in sandboxed terminal environments, concurrent mkdir calls on existing directories
// occasionally throw transient EPERM instead of EEXIST. Catch and handle gracefully.
const origMkdir = fs.promises.mkdir;
fs.promises.mkdir = async function (dir, options) {
  for (let i = 0; i < 5; i++) {
    try {
      return await origMkdir.call(this, dir, options);
    } catch (err) {
      if (err && (err.code === "EPERM" || err.code === "EEXIST") && fs.existsSync(dir)) return dir;
      if (i === 4) throw err;
      await new Promise((r) => setTimeout(r, 100));
    }
  }
};

const origCbMkdir = fs.mkdir;
fs.mkdir = function (dir, options, callback) {
  const cb = typeof options === "function" ? options : callback;
  const opts = typeof options === "function" ? undefined : options;
  const wrappedCb = (err, result) => {
    if (err && (err.code === "EPERM" || err.code === "EEXIST") && fs.existsSync(dir)) {
      return cb(null, dir);
    }
    return cb(err, result);
  };
  return origCbMkdir.call(this, dir, opts, wrappedCb);
};

const origSyncMkdir = fs.mkdirSync;
fs.mkdirSync = function (dir, options) {
  try {
    return origSyncMkdir.call(this, dir, options);
  } catch (err) {
    if (err && (err.code === "EPERM" || err.code === "EEXIST") && fs.existsSync(dir)) return dir;
    throw err;
  }
};

// Content-Security-Policy (docs/security.md): where the browser may load scripts, styles, images, frames and data from.
// Enforced since 2026-11-28 (P1-1): e2e/csp.spec.ts loads each top-level page in CI and fails on any violation, so a
// source this list misses on page load shows up there before a release; code that loads only after a click (previews,
// OCR) was checked by reading it (docs/security.md). To go back to reporting only, rename the header below to
// Content-Security-Policy-Report-Only.
// 'unsafe-inline' scripts: Next's own inline scripts and the palette boot script carry no nonce; the policy still stops
// outside scripts, plugins, a changed <base>, framing by other sites, and forms or fetches to unlisted hosts.
const CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'", // wasm: receipt OCR (Tesseract, served from this site)
  "style-src 'self' 'unsafe-inline'", // Framer Motion and Next set inline styles
  "img-src 'self' data: blob: https://tile.openstreetmap.org", // Trips maps (Leaflet + OpenStreetMap tiles)
  "font-src 'self' data:", // next/font serves the brand fonts from this site
  "media-src 'self' blob: data:",
  // Uploads go from the browser straight to the account's Drive; the password meter checks Have I Been Pwned (k-anonymity).
  "connect-src 'self' https://www.googleapis.com https://api.pwnedpasswords.com",
  "worker-src 'self' blob:",
  "frame-src 'self' blob: data:", // PDF previews, the Vault's backup-codes viewer
  "frame-ancestors 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join("; ");

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // This build's commit, so each release registers a new service worker and open apps offer a refresh (lib/pwa.ts).
  env: { NEXT_PUBLIC_BUILD_ID: (process.env.VERCEL_GIT_COMMIT_SHA || process.env.GITHUB_SHA || "dev").slice(0, 7), NEXT_PUBLIC_APP_VERSION: require("./package.json").version },
  experimental: {
    optimizePackageImports: [
      "lucide-react",
      "@material/material-color-utilities",
      "framer-motion",
      "world-countries",
      "date-fns",
      "recharts",
    ],
  },
  // /api/flags reads the flag SVGs by a computed path, so the build's file tracing can't see them: ship them with
  // that route on Vercel.
  outputFileTracingIncludes: {
    "/api/flags/*": ["./node_modules/world-countries/data/*.svg"], // a glob: "[code]" would be a character class
  },
  // wobnimo (the Home mascot trial) exports only an "import" condition, which Next's server pass doesn't match even
  // though the mascot never renders there: point the one import at its file.
  webpack(config) {
    config.resolve.alias = { ...config.resolve.alias, "wobnimo/react$": require("path").join(__dirname, "node_modules/wobnimo/dist/react.js") };
    return config;
  },
  // No other site may show these pages in a frame (the app frames only its own pages), browsers mustn't guess a
  // file's type, and links out don't carry the page's full address.
  // The installed app (ADR 0015): the service worker and manifest are always checked for a newer copy, so a release
  // reaches installed apps; splash screens and icons never change under the same name.
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Content-Security-Policy", value: CSP },
        ],
      },
      { source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache, no-store, must-revalidate" }, { key: "Content-Type", value: "application/javascript; charset=utf-8" }] },
      { source: "/manifest.webmanifest", headers: [{ key: "Cache-Control", value: "public, max-age=0, must-revalidate" }] },
      { source: "/splash/:file*", headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }] },
    ];
  },
};

module.exports = nextConfig;
