import type { MetadataRoute } from "next";

// Web app manifest (/manifest.webmanifest): "Add to Home Screen" opens the app full-screen. public/sw.js adds the offline page.
const sizes = [192, 384, 512];

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Sarvam Maya Core",
    short_name: "Maya Core",
    description: "Your private life dashboard: money, health, documents and plans in one place.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#12140e",
    theme_color: "#12140e",
    icons: [
      ...sizes.map((size) => ({ src: `/icons/icon-${size}.png`, sizes: `${size}x${size}`, type: "image/png", purpose: "any" as const })),
      ...sizes.map((size) => ({ src: `/icons/maskable-${size}.png`, sizes: `${size}x${size}`, type: "image/png", purpose: "maskable" as const })),
    ],
  };
}
