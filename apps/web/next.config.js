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
