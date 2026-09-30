// WCAG AA contrast for every palette in both modes. Run: npm run check:palettes (CI runs it too).
// Body text pairs need 4.5:1; the sidebar nav labels are bold, so they need 3:1.
import { ACCENT_PRESETS, PALETTES, onAccentFor } from "./palettes";

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export function contrast(a: string, b: string) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const failures: string[] = [];
for (const p of PALETTES) {
  for (const mode of ["light", "dark"] as const) {
    const { main, sidebar } = p[mode];
    const pairs: [string, string, string, number][] = [
      ["main.text / main.bg", main.text, main.bg, 4.5],
      ["main.onAccent / main.accent", main.onAccent, main.accent, 4.5],
      ["sidebar.text / sidebar.bg", sidebar.text, sidebar.bg, 3],
      ["sidebar.activeText / sidebar.activeBg", sidebar.activeText, sidebar.activeBg, 3],
    ];
    for (const [label, fg, bg, min] of pairs) {
      const ratio = contrast(fg, bg);
      if (ratio < min) failures.push(`${p.id} ${mode} ${label}: ${ratio.toFixed(2)} < ${min}`);
    }
  }
}

// Accent colour presets: button text picked by onAccentFor() must read at 4.5:1.
for (const hex of ACCENT_PRESETS) {
  const ratio = contrast(onAccentFor(hex), hex);
  if (ratio < 4.5) failures.push(`accent preset ${hex} with ${onAccentFor(hex)} text: ${ratio.toFixed(2)} < 4.5`);
}

if (failures.length) {
  console.error(`Palette contrast failures (${failures.length}):\n${failures.join("\n")}`);
  process.exit(1);
}
console.log(`All ${PALETTES.length * 2} palette variants and ${ACCENT_PRESETS.length} accent presets pass WCAG AA contrast.`);
