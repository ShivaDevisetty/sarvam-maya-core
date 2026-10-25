import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { paletteBootScript } from "@/theme/applyPalette";

export const metadata: Metadata = {
  title: "Personal Dashboard",
  description: "Private personal dashboard (sarvam-maya-core)",
  // iPhone "Add to Home Screen": opens full-screen with this name; the icon is app/apple-icon.png.
  appleWebApp: { capable: true, title: "Sarvam", statusBarStyle: "default" },
};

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

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // The inline script sets the colour variables from the last cached choice before first paint (no flash);
    // it changes attributes on <html>, hence suppressHydrationWarning.
    <html lang="en" className={metropolis.variable} suppressHydrationWarning>
      <head>
        <meta name="theme-color" content="#FFFFFF" />
        <script dangerouslySetInnerHTML={{ __html: paletteBootScript() }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
