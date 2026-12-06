// Splits Brand Kit V3.2's mark into its seven colour segments for the startup motion concepts (ADR 0031), and writes
// the shared timeline both apps read. Nothing is redrawn: every pixel of the kit's transparent 512 mark lands in exactly
// one layer, unchanged, so the layers drawn together at rest ARE the kit file (checked below, and again by
// apps/mobile/test/logo_motion_test.dart). Usage: node scripts/make-logo-layers.mjs (from apps/web).
import { createHash } from "node:crypto";
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = join(dirname(fileURLToPath(import.meta.url)), "../../..");
const SOURCE = join(root, "apps/mobile/assets/images/sarvix-logo.png"); // = the kit's 02-png/logo-transparent-512.png
const KIT_SHA1 = "06e365f8301a76b9e4bc2cb1aeb00aad59ac89e2";
const OUT = join(root, "apps/mobile/assets/brand/motion");

const src = readFileSync(SOURCE);
const sha1 = createHash("sha1").update(src).digest("hex");
if (sha1 !== KIT_SHA1) throw new Error(`${SOURCE} is not the Brand Kit V3.2 mark (sha1 ${sha1})`);

const { data, info } = await sharp(src).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const W = info.width, H = info.height, N = W * H;

function hsv(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), d = mx - Math.min(r, g, b);
  let h = 0;
  if (d) h = 60 * (mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4);
  return [h, mx ? d / mx : 0, mx];
}
// The seven hues of the swirl (measured from the kit file's hue histogram): red, orange, green, teal, blue, purple, magenta.
const HUES = ["red", "orange", "green", "teal", "blue", "purple", "magenta"];
const bucket = (h) => (h >= 330 || h < 8 ? 0 : h < 70 ? 1 : h < 150 ? 2 : h < 190 ? 3 : h < 240 ? 4 : h < 285 ? 5 : 6);

// 1. Clearly coloured, opaque pixels take their hue's label.
const label = new Int8Array(N).fill(-1);
for (let i = 0; i < N; i++) {
  if (data[i * 4 + 3] <= 128) continue;
  const [h, s, v] = hsv(data[i * 4], data[i * 4 + 1], data[i * 4 + 2]);
  if (s > 0.3 && v > 0.15) label[i] = bucket(h);
}
// 2. Only the largest connected piece of each label stays; stray specks join their neighbours in step 3.
const neighbours = (p) => {
  const x = p % W, y = (p / W) | 0, out = [];
  if (x > 0) out.push(p - 1);
  if (x < W - 1) out.push(p + 1);
  if (y > 0) out.push(p - W);
  if (y < H - 1) out.push(p + W);
  return out;
};
const seen = new Uint8Array(N);
for (let L = 0; L < 7; L++) {
  const pieces = [];
  for (let i = 0; i < N; i++) {
    if (label[i] !== L || seen[i]) continue;
    const stack = [i], piece = [];
    seen[i] = 1;
    while (stack.length) {
      const p = stack.pop();
      piece.push(p);
      for (const q of neighbours(p)) if (!seen[q] && label[q] === L) { seen[q] = 1; stack.push(q); }
    }
    pieces.push(piece);
  }
  pieces.sort((a, b) => b.length - a.length);
  if (!pieces.length) throw new Error(`no ${HUES[L]} segment found`);
  for (const piece of pieces.slice(1)) for (const p of piece) label[p] = -1;
}
// 3. Every other visible pixel (highlights, soft edges) goes to the nearest labelled one.
let front = [];
for (let i = 0; i < N; i++) if (label[i] >= 0) front.push(i);
while (front.length) {
  const next = [];
  for (const p of front) for (const q of neighbours(p)) if (label[q] === -1) { label[q] = label[p]; next.push(q); }
  front = next;
}

// 4. One full-size layer per segment; the order is clockwise from twelve o'clock.
const segs = HUES.map((name, L) => {
  let n = 0, sx = 0, sy = 0, r = 0, g = 0, b = 0;
  for (let i = 0; i < N; i++) {
    if (label[i] !== L || !data[i * 4 + 3]) continue;
    const a = data[i * 4 + 3];
    n += a; sx += (i % W) * a; sy += ((i / W) | 0) * a;
    r += data[i * 4] * a; g += data[i * 4 + 1] * a; b += data[i * 4 + 2] * a;
  }
  const cx = sx / n / W, cy = sy / n / H;
  const hex = "#" + [r, g, b].map((c) => Math.round(c / n).toString(16).padStart(2, "0")).join("").toUpperCase();
  const angle = (Math.atan2(cx - 0.5, -(cy - 0.5)) * 180) / Math.PI; // 0 = up, clockwise
  return { L, name, colour: hex, cx: +cx.toFixed(4), cy: +cy.toFixed(4), angle: +((angle + 360) % 360).toFixed(1) };
}).sort((a, b) => a.angle - b.angle);

mkdirSync(OUT, { recursive: true });
const rebuilt = Buffer.alloc(N * 4);
for (const [i, seg] of segs.entries()) {
  const layer = Buffer.alloc(N * 4);
  for (let p = 0; p < N; p++) {
    if (label[p] !== seg.L) continue;
    data.copy(layer, p * 4, p * 4, p * 4 + 4);
    data.copy(rebuilt, p * 4, p * 4, p * 4 + 4);
  }
  seg.file = `segment-${i}.png`;
  await sharp(layer, { raw: { width: W, height: H, channels: 4 } }).png({ compressionLevel: 9 }).toFile(join(OUT, seg.file));
}
// The parity the concepts rely on: the seven layers together are the kit file, pixel for pixel.
if (!rebuilt.equals(data)) throw new Error("the layers don't rebuild the kit mark exactly");

// The hidden S's centre line (the mark's negative space, in 0..1 of the mark), for the Signature S stroke: cubic Béziers.
const sPath = [[0.629, 0.441], [0.586, 0.361, 0.43, 0.322, 0.355, 0.391], [0.313, 0.434, 0.348, 0.473, 0.42, 0.492],
  [0.512, 0.516, 0.629, 0.551, 0.613, 0.621], [0.598, 0.688, 0.512, 0.73, 0.391, 0.754]];

const motion = {
  note: "Made by apps/web/scripts/make-logo-layers.mjs from the Brand Kit V3.2 mark; ADR 0031. Don't edit by hand.",
  source: { file: "assets/images/sarvix-logo.png", sha1, size: W },
  // Shared by every concept and both apps: total length, when skip is allowed, when the lockup comes in.
  timeline: { totalMs: 3200, skipAfterMs: 1000, markRestMs: 2400, lockupInMs: [2300, 2900] },
  concepts: [
    { id: "continuum", name: "Continuum Flow", summary: "Module icons become ribbons of light that trace the S and turn into the mark." },
    { id: "assembly", name: "Precision Assembly", summary: "The seven real pieces glide in from their own directions and lock together." },
    { id: "signature", name: "Signature S", summary: "One luminous S is drawn, folds through a turn, and the swirl opens around it." },
    { id: "prism", name: "Prism Bloom", summary: "A pearl of light splits into seven colours, blooms out and folds into the mark." },
  ],
  // Continuum Flow's seven module icons (Solar ids from components/icons/solar.registry.json), one per segment.
  modules: ["notes", "tasks", "calendar", "trips", "vault", "fitness", "cashflow"],
  sPath,
  segments: segs.map(({ L: _L, ...s }) => s),
};
writeFileSync(join(OUT, "motion.json"), JSON.stringify(motion, null, 2) + "\n");

// The web preview (docs/logo-motion/index.html) reads the same data, plus what it can't fetch from a file:// page: the
// seven module glyphs (Bold Duotone, from the web's Solar sprite) and the kit's wordmarks.
const solarDir = join(root, "apps/web/public/icons/solar");
const sprite = readFileSync(join(solarDir, readdirSync(solarDir).find((f) => f.startsWith("bold-duotone."))), "utf8");
const registry = JSON.parse(readFileSync(join(root, "apps/web/src/components/icons/solar.registry.json"), "utf8"));
const glyph = (id) => {
  const at = sprite.indexOf(`<symbol id="${registry.icons[id]}"`);
  if (at < 0) throw new Error(`no Solar symbol for ${id}`);
  return sprite.slice(sprite.indexOf(">", at) + 1, sprite.indexOf("</symbol>", at));
};
const web = {
  ...motion,
  layerBase: "../../apps/mobile/assets/brand/motion/",
  moduleGlyphs: Object.fromEntries(motion.modules.map((id) => [id, glyph(id)])),
  wordmarks: Object.fromEntries(["light", "dark"].map((t) => [t, readFileSync(join(root, `apps/web/public/brand/v3/wordmark-${t}.svg`), "utf8")])),
};
mkdirSync(join(root, "docs/logo-motion"), { recursive: true });
writeFileSync(join(root, "docs/logo-motion/motion-data.js"), `// Made by apps/web/scripts/make-logo-layers.mjs; don't edit by hand.\nwindow.SARVIX_MOTION = ${JSON.stringify(web)};\n`);
console.log(`7 layers rebuild the kit mark exactly; ${segs.map((s) => `${s.name} ${s.colour} ${s.angle}°`).join(", ")}`);
