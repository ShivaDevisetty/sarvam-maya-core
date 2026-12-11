import type { MetadataRoute } from "next";

// Web app manifest (/manifest.webmanifest): installing (Android) or "Add to Home Screen" (iPhone) opens the app full-screen
// at the dashboard (the server sends members on to Spending). public/sw.js adds the offline page; ADR 0015.
const sizes = [192, 384, 512];

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Sarvix Core",
    short_name: "Sarvix",
    description: "Everything That Matters. One Place. Money, notes, tasks, passwords & more.",
    id: "/",
    start_url: "/dashboard",
    scope: "/",
    display: "standalone",
    orientation: "any", // it turns with the phone, as a browser tab does (WCAG 1.3.4)
    // The default scheme's page colour (palettes.ts, light): the launch screen and title bar until the app paints the
    // account's own colours (applyPalette sets theme-color live).
    // Brand Kit V3.2's manifest-icons.json: white, the colour the icons are drawn on, so Android's install splash shows
    // no square behind the icon. theme_color stays Pearl Aurora's page colour (theme/palettes.ts NEUTRALS.light.bg).
    background_color: "#FFFFFF",
    theme_color: "#F7FAFC",
    icons: [
      ...sizes.map((size) => ({ src: `/icons/icon-${size}.png`, sizes: `${size}x${size}`, type: "image/png", purpose: "any" as const })),
      ...sizes.map((size) => ({ src: `/icons/maskable-${size}.png`, sizes: `${size}x${size}`, type: "image/png", purpose: "maskable" as const })),
    ],
    // Long-press the installed app's icon (Android): Quick Expense opens straight away. iPhones don't offer these.
    shortcuts: [{ name: "Quick expense", short_name: "Expense", url: "/budget?action=quick", icons: [{ src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }] }],
  };
}
