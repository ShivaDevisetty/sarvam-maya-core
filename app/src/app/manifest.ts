import type { MetadataRoute } from "next";

// Web app manifest (/manifest.webmanifest): "Add to Home screen" opens the dashboard full-screen like an app.
// Colours are the default palette (Cyprus × Sand). No service worker: the app needs the network and a sign-in anyway.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Sarvam Maya Core",
    short_name: "Sarvam",
    description: "Private personal dashboard",
    start_url: "/dashboard",
    display: "standalone",
    background_color: "#F0EDE4",
    theme_color: "#004741",
    icons: [
      { src: "/icons/app-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/app-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/app-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
