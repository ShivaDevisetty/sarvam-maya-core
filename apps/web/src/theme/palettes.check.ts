// WCAG AA contrast for the colour scheme: Sarvix's five accents (and an accent saved before Sarvix, which reads as
// orange) in both modes. Run: npm run check:palettes (CI runs it too). Body text pairs need 4.5:1; buttons and the
// small marks on them 3:1.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { ACCENTS, NEUTRALS, schemeVars, accentFor } from "./palettes";

// The phone app's accent picker (apps/mobile/lib/theme/palettes.dart) is the same five, in the same order, default
// first: defaultAccent, then accentPresets.
{
  const dart = readFileSync(path.resolve(__dirname, "../../../mobile/lib/theme/palettes.dart"), "utf8");
  const hex = (argb: string) => `#${argb.slice(2).toUpperCase()}`;
  const first = dart.match(/const defaultAccent = Color\(0x([0-9A-Fa-f]{8})\);/);
  const list = dart.match(/const accentPresets = \[([^\]]*)\];/);
  assert.ok(first && list, "palettes.dart no longer declares defaultAccent and accentPresets the way this check reads them");
  const flutter = [hex(first[1]), ...[...list[1].matchAll(/Color\(0x([0-9A-Fa-f]{8})\)/g)].map((m) => hex(m[1]))];
  assert.deepEqual(flutter, ACCENTS.map((a) => a.accent), "the phone app's accents (palettes.dart) differ from the web app's ACCENTS");
}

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

const failures: string[] = [];
if (accentFor("#123456").name !== "Teal" || accentFor(null).name !== "Teal" || accentFor("#1f6fd1").name !== "Blue") {
  failures.push("accentFor: an unknown or missing accent should read as teal, a known one in any case as itself");
}

// The phone app's Pearl neutrals (palettes.dart pearlNeutrals) are the web's NEUTRALS, in the same order.
{
  const dart = readFileSync(path.resolve(__dirname, "../../../mobile/lib/theme/palettes.dart"), "utf8");
  for (const mode of ["light", "dark"] as const) {
    const block = dart.match(new RegExp(`const pearl${mode === "light" ? "Light" : "Dark"} = PearlNeutrals\\(([^;]*)\\);`));
    if (!block) { failures.push(`palettes.dart no longer declares pearl${mode === "light" ? "Light" : "Dark"} the way this check reads it`); continue; }
    const flutter = Object.fromEntries([...block[1].matchAll(/(\w+): Color\(0x[0-9A-Fa-f]{2}([0-9A-Fa-f]{6})\)/g)].map((m) => [m[1], `#${m[2].toUpperCase()}`]));
    for (const [key, hex] of Object.entries(NEUTRALS[mode])) {
      if (flutter[key] !== hex) failures.push(`palettes.dart pearl ${mode} ${key} is ${flutter[key] ?? "missing"}, the web's is ${hex}`);
    }
  }
}
if (new Set(ACCENTS.map((a) => a.accent)).size !== ACCENTS.length) failures.push("two accents share a colour, so both would show as selected");

// Income and spending amounts (globals.css --income / --expense, fixed per mode).
const AMOUNTS = { light: ["#296B2A", "#A73830"], dark: ["#86CC7E", "#FF9286"] };
const accents = [...ACCENTS.map((a) => a.accent), "#1B447A"]; // the last: an accent saved before Pearl
for (const accent of accents) {
  for (const mode of ["light", "dark"] as const) {
    const v = schemeVars(accent, mode);
    const bg = rgb(v["--bg"]);
    const surface = rgb(v["--surface"], bg);
    const pairs: [string, number[], number[], number][] = [
      ["text / bg", rgb(v["--text"]), bg, 4.5],
      ["text / surface", rgb(v["--text"]), surface, 4.5],
      ["muted / bg", rgb(v["--text-muted"], bg), bg, 4.5],
      ["muted / surface", rgb(v["--text-muted"], surface), surface, 4.5],
      ["on-accent / accent", rgb(v["--on-accent"]), rgb(v["--accent"]), 4.5],
      ["accent-text / bg", rgb(v["--accent-text"]), bg, 4.5],
      ["accent-text / surface", rgb(v["--accent-text"]), surface, 4.5],
      ["on-container / container", rgb(v["--on-container"]), rgb(v["--container"]), 4.5],
      ["btn-fg / btn-bg", rgb(v["--btn-fg"]), rgb(v["--btn-bg"]), 4.5],
      ["on-secondary / secondary (add button icon)", rgb(v["--on-secondary"]), rgb(v["--secondary"]), 3],
      ["accent / bg (toggles)", rgb(v["--accent"]), bg, 3],
      ["on-container / nav-indicator (phone bar icon)", rgb(v["--on-container"]), rgb(v["--nav-indicator"]), 3],
      ["text / nav-bg (phone bar labels)", rgb(v["--text"]), rgb(v["--nav-bg"]), 4.5],
      ["sb-active-text / sb-active-bg (open page)", rgb(v["--sb-active-text"]), rgb(v["--sb-active-bg"]), 4.5],
    ];
    for (const back of [v["--bg"], v["--surface"], v["--surface-2"]]) {
      for (const fg of AMOUNTS[mode]) pairs.push([`amount ${fg} / ${back}`, rgb(fg), rgb(back), 4.5]);
    }
    for (const [label, fg, back, min] of pairs) {
      const ratio = contrast(fg, back);
      if (ratio < min) failures.push(`${accent} ${mode} ${label}: ${ratio.toFixed(2)} < ${min}`);
    }
  }
}

if (failures.length) {
  console.error(`Colour contrast failures (${failures.length}):\n${failures.join("\n")}`);
  process.exit(1);
}
console.log(`All ${ACCENTS.length} Pearl accents (and an older saved accent) × 2 modes pass WCAG AA contrast; the phone app has the same ${ACCENTS.length}.`);
