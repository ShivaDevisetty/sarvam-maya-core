import type { Metadata, Viewport } from "next";
import { Bruno_Ace_SC, Rajdhani } from "next/font/google";
import localFont from "next/font/local";
import { headers } from "next/headers";
import "./globals.css";
import "@/theme/sarvix.css";
import { paletteBootScript } from "@/theme/applyPalette";
import { ServiceWorkerRegister } from "@/components/ServiceWorkerRegister";
import { ErrorReporter } from "@/components/ErrorReporter";
import { SPLASH_SEEN_SCRIPT } from "@/components/brand/AppSplash";
import { NONCE_HEADER } from "@/lib/csp";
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
  description: "Everything That Matters. One Place. Money, notes, tasks, passwords & more.",
  // iPhone "Add to Home Screen": opens full-screen under the status bar with this name and icon.
  appleWebApp: { capable: true, title: "Sarvix", statusBarStyle: "black-translucent", startupImage },
  // Listing icons here replaces Next's automatic link for app/icon.png, so the tab icon is named too.
  icons: { icon: "/icon.png", apple: "/icons/apple-touch-icon.png" },
  // A shared link's preview: Brand Kit V3.2's 512 icon, square (a wide card would crop the mark). The site's own address
  // comes from Vercel at build time (Next's metadataBase fallback), never a hard-coded host.
  openGraph: { type: "website", siteName: "SARVIX CORE", title: "SARVIX CORE", description: "Everything That Matters. One Place. Money, notes, tasks, passwords & more.", images: [{ url: "/icons/icon-512.png", width: 512, height: 512, alt: "SARVIX CORE" }] },
  twitter: { card: "summary", title: "SARVIX CORE", description: "Everything That Matters. One Place.", images: ["/icons/icon-512.png"] },
  other: { "apple-mobile-web-app-capable": "yes" }, // Next 15 now writes only mobile-web-app-capable for appleWebApp.capable
};

// Edge to edge in standalone mode: PageHeader, the sidebar and the phone bar pad themselves with env(safe-area-inset-*).
// interactiveWidget: Android's keyboard shrinks the layout, as iPhone's does, so bottom-pinned fields stay above it.
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", interactiveWidget: "resizes-content" };

// Fonts, all open-licence and served from this app (Next downloads the Google ones at build time, never at run time):
// Metropolis (./fonts) for all text and headings, and the locked Sarvix brand: the SARVIX CORE wordmark in Bruno Ace SC
// and the tagline in Rajdhani (components/brand/SarvixLockup.tsx). Nothing shows above semibold (theme/sarvix.css), so
// only 400-600 are loaded.
const appFont = localFont({
  src: [
    { path: "./fonts/metropolis-latin-400-normal.woff2", weight: "400" },
    { path: "./fonts/metropolis-latin-500-normal.woff2", weight: "500" },
    { path: "./fonts/metropolis-latin-600-normal.woff2", weight: "600" },
  ],
  variable: "--font-app",
  display: "swap",
});
const brandFont = Bruno_Ace_SC({ weight: "400", subsets: ["latin"], variable: "--font-brand", display: "swap" });
const taglineFont = Rajdhani({ weight: "600", subsets: ["latin"], variable: "--font-tagline", display: "swap" });

// Reading the nonce makes every page render per request: a prerendered one would carry no nonce, and its scripts
// wouldn't run. Browsers hide a script's nonce from the page, hence suppressHydrationWarning on them.
export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const nonce = (await headers()).get(NONCE_HEADER) ?? undefined;
  return (
    // The inline script sets the colour variables from the last cached choice before first paint (no flash);
    // it changes attributes on <html>, hence suppressHydrationWarning.
    <html lang="en" data-palette="sarvix" data-icon-color="colorful" className={`${appFont.variable} ${brandFont.variable} ${taglineFont.variable}`} suppressHydrationWarning>
      <head>
        <meta name="theme-color" content="#F7FAFC" />
        <script nonce={nonce} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: paletteBootScript() }} />
        <script nonce={nonce} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: SPLASH_SEEN_SCRIPT }} />
      </head>
      <body>
        <ServiceWorkerRegister />
        <ErrorReporter />
        {children}
      </body>
    </html>
  );
}
