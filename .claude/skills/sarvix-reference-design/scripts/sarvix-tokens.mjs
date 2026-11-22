// Sarvix's own tokens, read (never written) from the files that define them, and the rules that place a reference
// site's measured value against them: Reuse, Adapt, Approval required or Reject. The rules follow CLAUDE.md's UI
// section and DESIGN.md: Metropolis only, never above semibold, colours only from scheme tokens, motion under 300 ms.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { deltaE, parseColour, toHex, toOklab } from "./colour.mjs";

/** The files the tokens come from, relative to the repository root. Read only. */
export const TOKEN_FILES = {
  globals: "apps/web/src/app/globals.css",
  sarvix: "apps/web/src/theme/sarvix.css",
  palettes: "apps/web/src/theme/palettes.ts",
  tailwind: "apps/web/tailwind.config.ts",
};

const firstBlock = (css, selector) => {
  const at = css.indexOf(`${selector} {`);
  if (at < 0) return "";
  let depth = 0;
  for (let i = css.indexOf("{", at); i < css.length; i++) {
    if (css[i] === "{") depth++;
    if (css[i] === "}" && --depth === 0) return css.slice(at, i);
  }
  return "";
};

const declarations = (block) => {
  const out = {};
  for (const m of block.matchAll(/--([a-z0-9-]+)\s*:\s*([^;]+);/gi)) if (!(m[1] in out)) out[m[1]] = m[2].trim();
  return out;
};

/** Sarvix's tokens from the source files: colours (name → hex), radii (name → px), fonts and the rules' limits. */
export function loadSarvixTokens(root, read = (p) => readFileSync(join(root, p), "utf8")) {
  const globals = declarations(firstBlock(read(TOKEN_FILES.globals), ":root"));
  const sarvix = declarations(firstBlock(read(TOKEN_FILES.sarvix), 'html[data-palette="sarvix"]'));
  const vars = { ...globals, ...sarvix }; // sarvix.css is loaded after globals.css and wins
  const colours = {};
  for (const [name, value] of Object.entries(vars)) {
    const c = parseColour(value);
    if (c && c.a === 1) colours[`--${name}`] = toHex(c);
  }
  // The five accents (and their second shades) from the palette list.
  for (const m of read(TOKEN_FILES.palettes).matchAll(/name:\s*"([^"]+)",\s*accent:\s*"(#[0-9a-f]{6})",\s*accent2:\s*"(#[0-9a-f]{6})"/gi)) {
    colours[`accent (${m[1]})`] = m[2].toUpperCase();
    colours[`accent2 (${m[1]})`] = m[3].toUpperCase();
  }
  const px = (v) => (/^-?[\d.]+px$/.test(String(v)) ? parseFloat(v) : null);
  const radii = { "rounded-card (--radius-card)": px(vars["radius-card"]) };
  const chip = read(TOKEN_FILES.tailwind).match(/chip:\s*"(\d+)px"/);
  if (chip) radii["rounded-chip"] = Number(chip[1]);
  Object.assign(radii, { rounded: 4, "rounded-md": 6, "rounded-lg": 8, "rounded-xl": 12, "rounded-2xl": 16, "rounded-3xl": 24, "rounded-full": 9999 });
  for (const k of Object.keys(radii)) if (radii[k] === null) delete radii[k];
  return {
    colours,
    radii,
    font: "Metropolis",
    maxWeight: 600, // CLAUDE.md: never above semibold
    maxUiMotionMs: 300, // review-animations: UI motion under 300 ms
    spacingStep: 4, // Tailwind 3's spacing scale
  };
}

const nearest = (entries, score) => {
  let best = null;
  for (const [name, value] of entries) {
    const d = score(value);
    if (d !== null && (best === null || d < best.d)) best = { name, value, d };
  }
  return best;
};

/** Where a measured colour stands against Sarvix's colours. */
export function placeColour(value, tokens) {
  const c = parseColour(value);
  if (!c) return { verdict: "Reject", token: "—", why: "not a colour the report could read" };
  if (c.a === 0) return { verdict: "Reject", token: "—", why: "transparent" };
  const best = nearest(Object.entries(tokens.colours), (hex) => deltaE(c, parseColour(hex)));
  if (!best) return { verdict: "Approval required", token: "—", why: "no Sarvix colour to compare with" };
  const d = Math.round(best.d * 10) / 10;
  // A grey (almost no chroma) maps onto Sarvix's greys more loosely than a hue does: black text becomes --text. A hue
  // further than ΔE 12 from every Sarvix colour (a link blue next to the Blue accent, say) is the owner's call.
  const lab = toOklab(c);
  const neutral = Math.hypot(lab.a, lab.b) < 0.03;
  if (d <= 3) return { verdict: "Reuse", token: best.name, why: `ΔE ${d} from ${best.value}` };
  if (d <= (neutral ? 30 : 12)) return { verdict: "Adapt", token: best.name, why: `use ${best.value} (ΔE ${d})` };
  return { verdict: "Approval required", token: best.name, why: `nearest is ${best.value} at ΔE ${d}: a new colour would be a new token` };
}

/** Where a measured corner radius stands (px). */
export function placeRadius(value, tokens) {
  const r = parseFloat(value);
  if (!Number.isFinite(r)) return { verdict: "Reject", token: "—", why: "not a length" };
  const best = nearest(Object.entries(tokens.radii), (t) => Math.abs((r >= 9999 ? 9999 : r) - t));
  if (best.d <= 2) return { verdict: "Reuse", token: best.name, why: `${r}px ≈ ${best.value}px` };
  return { verdict: "Adapt", token: best.name, why: `${r}px → ${best.value}px (Sarvix keeps its own corners)` };
}

/** Where a measured spacing value stands against Tailwind's 4 px steps (px). */
export function placeSpacing(value, tokens) {
  const v = parseFloat(value);
  if (!Number.isFinite(v)) return { verdict: "Reject", token: "—", why: "not a length" };
  const step = Math.round(v / tokens.spacingStep);
  const token = `${step} (= ${step * tokens.spacingStep}px)`;
  return v % tokens.spacingStep === 0
    ? { verdict: "Reuse", token, why: "on the 4 px scale" }
    : { verdict: "Adapt", token, why: `${v}px rounds to ${step * tokens.spacingStep}px` };
}

/** Where a font family stands: Sarvix uses Metropolis everywhere; changing it is the owner's decision. */
export function placeFont(family, tokens) {
  const first = String(family).split(",")[0].replace(/["']/g, "").trim();
  return first.toLowerCase() === tokens.font.toLowerCase()
    ? { verdict: "Reuse", token: tokens.font, why: "same family" }
    : { verdict: "Adapt", token: tokens.font, why: `keep ${tokens.font}; adopting "${first}" would be a global font change (approval required)` };
}

/** Where a font weight stands: Sarvix never goes above semibold. */
export function placeWeight(weight, tokens) {
  const w = Number(weight);
  if (!Number.isFinite(w)) return { verdict: "Reject", token: "—", why: "not a weight" };
  return w <= tokens.maxWeight
    ? { verdict: "Reuse", token: String(w), why: "within Sarvix's weights" }
    : { verdict: "Adapt", token: String(tokens.maxWeight), why: `${w} is above semibold; Sarvix uses ${tokens.maxWeight}` };
}

/** Where a transition or animation duration stands (ms): UI motion stays under 300 ms. */
export function placeDuration(ms, tokens) {
  const v = Number(ms);
  if (!Number.isFinite(v)) return { verdict: "Reject", token: "—", why: "not a duration" };
  if (v === 0) return { verdict: "Reuse", token: "none", why: "no motion" };
  return v <= tokens.maxUiMotionMs
    ? { verdict: "Adapt", token: "lib/motion.ts", why: `${v}ms: rebuild with Sarvix's motion variants, then review-animations` }
    : { verdict: "Reject", token: "lib/motion.ts", why: `${v}ms is slower than Sarvix's UI motion; keep it only with a stated reason` };
}

/** Where a box shadow stands: Sarvix cards are flat (sarvix.css), so a reference's depth is adapted, not copied. */
export function placeShadow(shadow) {
  const s = String(shadow).trim();
  if (!s || s === "none") return { verdict: "Reuse", token: "flat card", why: "no shadow, like Sarvix's cards" };
  return { verdict: "Adapt", token: "shadow-card / --sx-pop", why: "use Sarvix's depth tokens: flat cards, --sx-pop only on floating layers" };
}
