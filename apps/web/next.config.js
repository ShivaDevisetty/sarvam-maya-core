const fs = require("fs");
// On Windows in sandboxed terminal environments, concurrent mkdir calls on existing directories
// occasionally throw transient EPERM instead of EEXIST. Catch and handle gracefully.
const origMkdir = fs.promises.mkdir;
fs.promises.mkdir = async function (dir, options) {
  try {
    return await origMkdir.call(this, dir, options);
  } catch (err) {
    if (err && (err.code === "EPERM" || err.code === "EEXIST") && fs.existsSync(dir)) {
      return dir;
    }
    if (err && err.code === "EPERM") {
      await new Promise((r) => setTimeout(r, 50));
      if (fs.existsSync(dir)) return dir;
      try {
        return await origMkdir.call(this, dir, options);
      } catch (err2) {
        if (err2 && (err2.code === "EPERM" || err2.code === "EEXIST") && fs.existsSync(dir)) {
          return dir;
        }
        throw err2;
      }
    }
    throw err;
  }
};

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // /api/flags reads the flag SVGs by a computed path, so the build's file tracing can't see them: ship them with
  // that route on Vercel.
  outputFileTracingIncludes: {
    "/api/flags/*": ["./node_modules/world-countries/data/*.svg"], // a glob: "[code]" would be a character class
  },
};

module.exports = nextConfig;
