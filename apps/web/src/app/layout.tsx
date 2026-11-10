import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { Bruno_Ace_SC, Rajdhani } from "next/font/google";
import "./globals.css";
import { paletteBootScript } from "@/theme/applyPalette";
import { ServiceWorkerRegister } from "@/components/ServiceWorkerRegister";
import { ErrorReporter } from "@/components/ErrorReporter";
import { SPLASH_SEEN_SCRIPT } from "@/components/brand/AppSplash";
import splashDevices from "@/data/splash-devices.json";

// iPhone launch screens for the installed app (scripts/make-splash.mjs, ADR 0015): the stag on the default page colour,
// light or dark to match the phone.
const startupImage = splashDevices.flatMap(({ width, height, ratio }) =>
  (["light", "dark"] as const).map((mode) => ({
    url: `/splash/apple-splash-${width * ratio}x${height * ratio}-${mode}.png`,
    media: `(device-width: ${width}px) and (device-height: ${height}px) and (-webkit-device-pixel-ratio: ${ratio}) and (orientation: portrait) and (prefers-color-scheme: ${mode})`,
  })));

export const metadata: Metadata = {
  title: "Sarvix Core",
  description: "Your whole world, one tap away. One ecosystem. Every part of your life.",
  // iPhone "Add to Home Screen": opens full-screen under the status bar with this name and icon.
  appleWebApp: { capable: true, title: "Sarvix", statusBarStyle: "black-translucent", startupImage },
  // Listing icons here replaces Next's automatic link for app/icon.png, so the tab icon is named too.
  icons: { icon: "/icon.png", apple: "/icons/apple-touch-icon.png" },
  other: { "apple-mobile-web-app-capable": "yes" }, // Next 15 now writes only mobile-web-app-capable for appleWebApp.capable
};

// Edge to edge in standalone mode: PageHeader, the sidebar and the phone bar pad themselves with env(safe-area-inset-*).
// interactiveWidget: Android's keyboard shrinks the layout, as iPhone's does, so bottom-pinned fields stay above it.
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", interactiveWidget: "resizes-content" };

// Metropolis (public domain, fonts/METROPOLIS-LICENSE.txt), one of Cashew's fonts, also set in Budget. Served from this app.
const metropolis = localFont({
  src: [
    { path: "./fonts/metropolis-latin-300-normal.woff2", weight: "300" },
    { path: "./fonts/metropolis-latin-400-normal.woff2", weight: "400" },
    { path: "./fonts/metropolis-latin-500-normal.woff2", weight: "500" },
    { path: "./fonts/metropolis-latin-600-normal.woff2", weight: "600" },
    { path: "./fonts/metropolis-latin-700-normal.woff2", weight: "700" },
    { path: "./fonts/metropolis-latin-800-normal.woff2", weight: "800" },
  ],
  variable: "--font-metropolis",
  display: "swap",
});

// The Sarvix wordmark (Bruno Ace SC) and tagline (Rajdhani): open-licence fonts that Next downloads at build time and
// serves from this app, never from Google. Used only by components/brand/SarvixLockup.tsx.
const brandFont = Bruno_Ace_SC({ weight: "400", subsets: ["latin"], variable: "--font-brand", display: "swap" });
const taglineFont = Rajdhani({ weight: "600", subsets: ["latin"], variable: "--font-tagline", display: "swap" });

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // The inline script sets the colour variables from the last cached choice before first paint (no flash);
    // it changes attributes on <html>, hence suppressHydrationWarning.
    <html lang="en" className={`${metropolis.variable} ${brandFont.variable} ${taglineFont.variable}`} suppressHydrationWarning>
      <head>
        <meta name="theme-color" content="#F9F9F9" />
        <script dangerouslySetInnerHTML={{ __html: paletteBootScript() }} />
        <script dangerouslySetInnerHTML={{ __html: SPLASH_SEEN_SCRIPT }} />
      </head>
      <body>
        <ServiceWorkerRegister />
        <ErrorReporter />
        {children}
      </body>
    </html>
  );
}
