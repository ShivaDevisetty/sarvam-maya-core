import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { paletteBootScript } from "@/theme/applyPalette";

export const metadata: Metadata = {
  title: "Personal Dashboard",
  description: "Private personal dashboard (sarvam-maya-core)",
  // iPhone "Add to Home Screen": opens full-screen with this name; the icon is app/apple-icon.png.
  appleWebApp: { capable: true, title: "Sarvam", statusBarStyle: "default" },
};

// Cashew's fallback font (OFL). next/font downloads it at build time and serves it from this app, so pages never call Google.
const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // The inline script sets the colour variables from the last cached choice before first paint (no flash);
    // it changes attributes on <html>, hence suppressHydrationWarning.
    <html lang="en" className={inter.variable} suppressHydrationWarning>
      <head>
        <meta name="theme-color" content="#FFFFFF" />
        <script dangerouslySetInnerHTML={{ __html: paletteBootScript() }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
