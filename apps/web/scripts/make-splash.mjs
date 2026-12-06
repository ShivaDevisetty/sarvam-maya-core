#!/usr/bin/env node
// iPhone launch screens for the installed app (ADR 0015): Brand Kit V3.2's swirl-S mark (public/brand/v3/mark-512.png,
// the kit's transparent 512) on Pearl Aurora's page colour, light and dark,
// one per screen size in src/data/splash-devices.json. Run once after changing the icon or the list, then commit
// public/splash/:  node scripts/make-splash.mjs   (in apps/web)
import { mkdirSync, readFileSync } from "node:fs";
import sharp from "sharp";

const devices = JSON.parse(readFileSync(new URL("../src/data/splash-devices.json", import.meta.url), "utf8"));
const icon = new URL("../public/brand/v3/mark-512.png", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
const out = new URL("../public/splash/", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
const MODES = { light: "#F7FAFC", dark: "#0E161B" }; // theme/palettes.ts NEUTRALS: Pearl and Aurora Night page colour
mkdirSync(out, { recursive: true });

const seen = new Set();
for (const d of devices) {
  const [w, h] = [d.width * d.ratio, d.height * d.ratio];
  for (const [mode, background] of Object.entries(MODES)) {
    const file = `${out}apple-splash-${w}x${h}-${mode}.png`;
    if (seen.has(file)) continue;
    seen.add(file);
    const size = Math.round(Math.min(w, h) * 0.3);
    const mark = await sharp(icon).resize(size, size, { kernel: "lanczos3" }).toBuffer();
    await sharp({ create: { width: w, height: h, channels: 3, background } })
      .composite([{ input: mark, left: Math.round((w - size) / 2), top: Math.round(h * 0.42 - size / 2) }])
      .png({ compressionLevel: 9, palette: true })
      .toFile(file);
    console.log(file.split("/").pop());
  }
}
