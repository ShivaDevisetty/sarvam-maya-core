import type { Metadata } from "next";
import "./globals.css";
import { paletteBootScript } from "@/theme/applyPalette";

export const metadata: Metadata = {
  title: "Personal Dashboard",
  description: "Private personal dashboard (sarvam-maya-core)",
  // iPhone "Add to Home Screen": opens full-screen with this name; the icon is app/apple-icon.png.
  appleWebApp: { capable: true, title: "Sarvam", statusBarStyle: "default" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // The inline script sets the palette variables from the last cached choice before first paint (no flash);
    // it changes attributes on <html>, hence suppressHydrationWarning.
    <html lang="en" suppressHydrationWarning>
      <head>
        <meta name="theme-color" content="#004741" />
        <script dangerouslySetInnerHTML={{ __html: paletteBootScript() }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
