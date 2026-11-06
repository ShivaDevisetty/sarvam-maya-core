import type { MetadataRoute } from "next";

// Web app manifest (/manifest.webmanifest): "Add to Home Screen" opens the app full-screen. public/sw.js adds the offline page.
const sizes = [192, 384, 512];

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Sarvix Core",
    short_name: "Sarvix",
    description: "Your whole world, one tap away. One ecosystem. Every part of your life.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#FFFFFF", // the phone's own launch screen, matching the startup screen in light mode
    theme_color: "#12140e",
    icons: [
      ...sizes.map((size) => ({ src: `/icons/icon-${size}.png`, sizes: `${size}x${size}`, type: "image/png", purpose: "any" as const })),
      ...sizes.map((size) => ({ src: `/icons/maskable-${size}.png`, sizes: `${size}x${size}`, type: "image/png", purpose: "maskable" as const })),
    ],
  };
}
