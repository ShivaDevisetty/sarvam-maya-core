// WCAG AA contrast for the colour scheme: every accent preset (plus the default and a grey accent) in every colour
// style and mode. Run: npm run check:palettes (CI runs it too). Body text pairs need 4.5:1; tonal buttons
// (btn-fg on btn-bg) and the 16px sidebar labels need 3:1.
import { ACCENT_PRESETS, DEFAULT_ACCENT, PALETTE_ACCENTS, PALETTE_IDS, schemeVars } from "./palettes";

// A CSS colour as rgb, with an rgb(r g b / a) colour laid over `under`.
function rgb(color: string, under?: number[]): number[] {
  if (color.startsWith("#")) return [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
  const [r, g, b, a] = color.match(/[\d.]+/g)!.map(Number);
  return [r, g, b].map((c, i) => c * a + (under ?? [255, 255, 255])[i] * (1 - a));
}
function luminance([r, g, b]: number[]) {
  const [R, G, B] = [r, g, b].map((c) => c / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * R + 0.7152 * G + 0.0722 * B;
}
function contrast(a: number[], b: number[]) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const accents = [DEFAULT_ACCENT, ...ACCENT_PRESETS, ...PALETTE_ACCENTS.map((p) => p.accent), "#808080"];
const failures: string[] = [];
const seeds = accents.map((a) => a.toUpperCase());
if (new Set(seeds).size !== seeds.length) failures.push("two accents share a colour, so both would show as selected");
for (const accent of accents) {
  for (const palette of PALETTE_IDS) {
    for (const mode of ["light", "dark"] as const) {
      const v = schemeVars(accent, palette, mode);
      const bg = rgb(v["--bg"]);
      const surface = rgb(v["--surface"], bg);
      const pairs: [string, number[], number[], number][] = [
        ["text / bg", rgb(v["--text"]), bg, 4.5],
        ["text / surface", rgb(v["--text"]), surface, 4.5],
        ["muted / bg", rgb(v["--text-muted"], bg), bg, 4.5],
        ["muted / surface", rgb(v["--text-muted"], surface), surface, 4.5],
        ["on-accent / accent", rgb(v["--on-accent"]), rgb(v["--accent"]), 4.5],
        ["on-container / container", rgb(v["--on-container"]), rgb(v["--container"]), 4.5],
        ["btn-fg / btn-bg", rgb(v["--btn-fg"]), rgb(v["--btn-bg"]), 3],
        ["on-secondary / secondary (add button icon)", rgb(v["--on-secondary"]), rgb(v["--secondary"]), 3],
        ["accent / bg (links, toggles)", rgb(v["--accent"]), bg, 3],
        ["on-container / nav-indicator (phone bar icon)", rgb(v["--on-container"]), rgb(v["--nav-indicator"]), 3],
        ["text / nav-bg (phone bar labels)", rgb(v["--text"]), rgb(v["--nav-bg"]), 4.5],
      ];
      // An old palette's own sidebar colours (otherwise the sidebar uses the page's, checked above). These keep the old
      // palettes' rule, 3:1 for sidebar text: several of their pairs (True Pink, Brick Red) can't reach 4.5:1.
      if (v["--sb-bg"].startsWith("#")) {
        const sb = rgb(v["--sb-bg"]);
        pairs.push(
          ["sb-text / sb-bg", rgb(v["--sb-text"]), sb, 3],
          ["sb-muted / sb-bg", rgb(v["--sb-muted"]), sb, 3],
          ["sb-text / sb-input-bg (search)", rgb(v["--sb-text"]), rgb(v["--sb-input-bg"]), 3],
          ["sb-text / sb-hover", rgb(v["--sb-text"]), rgb(v["--sb-hover"]), 3],
          ["sb-active-text / sb-active-bg", rgb(v["--sb-active-text"]), rgb(v["--sb-active-bg"]), 3],
        );
      }
      for (const [label, fg, back, min] of pairs) {
        const ratio = contrast(fg, back);
        if (ratio < min) failures.push(`${accent} ${palette} ${mode} ${label}: ${ratio.toFixed(2)} < ${min}`);
      }
    }
  }
}

// Income and spending amounts (globals.css --income / --expense, fixed per mode) on every scheme's background, cards
// and fields.
const AMOUNTS = { light: ["#296B2A", "#A73830"], dark: ["#86CC7E", "#FF9286"] };
for (const accent of accents) {
  for (const palette of PALETTE_IDS) {
    for (const mode of ["light", "dark"] as const) {
      const v = schemeVars(accent, palette, mode);
      for (const back of [v["--bg"], v["--surface"], v["--surface-2"]]) {
        for (const fg of AMOUNTS[mode]) {
          const ratio = contrast(rgb(fg), rgb(back));
          if (ratio < 4.5) failures.push(`${accent} ${palette} ${mode} amount ${fg} on ${back}: ${ratio.toFixed(2)} < 4.5`);
        }
      }
    }
  }
}

if (failures.length) {
  console.error(`Colour contrast failures (${failures.length}):\n${failures.join("\n")}`);
  process.exit(1);
}
console.log(`All ${accents.length} accents × ${PALETTE_IDS.length} colour styles × 2 modes pass WCAG AA contrast.`);
