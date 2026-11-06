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

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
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
  // No other site may show these pages in a frame (Budget's Cashew frame is this site's own), browsers mustn't guess a
  // file's type, and links out don't carry the page's full address.
  async headers() {
    return [{
      source: "/:path*",
      headers: [
        { key: "X-Frame-Options", value: "SAMEORIGIN" },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      ],
    }];
  },
};

module.exports = nextConfig;
