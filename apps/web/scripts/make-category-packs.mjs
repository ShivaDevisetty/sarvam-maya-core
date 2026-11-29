// Builds the open-licence category picture packs (docs/category-icon-packs.md, lib/categoryLook.ts):
//   node scripts/make-category-packs.mjs <cache dir with fluent-tree.json and fluent-meta.json>
// 1. Matches each category picture name (lib/categoryIconList.ts) to an emoji by exact name or keyword, from
//    Microsoft's Fluent Emoji metadata. No match: the category keeps its Classic picture (nothing is guessed).
// 2. Downloads each matched emoji from Fluent Emoji (MIT: Flat, Color, High Contrast, 3D), Noto Emoji (2D SVGs,
//    Apache-2.0 per 2D/svg/LICENSE; its 3D images carry no licence of their own, so they're left out) and Twemoji (graphics CC-BY 4.0) into the cache, checks every SVG holds no script or outside link,
//    resizes the 3D PNGs to 96px WebP (sharp, already a dependency), then copies them to public/category-packs/<pack>/.
// 3. Writes src/lib/categoryPacks.json (the name -> emoji map and which emoji each pack has) and the same file for the
//    Flutter app (apps/mobile/assets/category-packs/manifest.json).
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const WEB = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const MOBILE = path.resolve(WEB, "..", "mobile");
const cache = process.argv[2];
if (!cache || !existsSync(path.join(cache, "fluent-meta.json"))) {
  console.error("Usage: node scripts/make-category-packs.mjs <cache dir with fluent-tree.json and fluent-meta.json>");
  process.exit(1);
}

// Category picture names and their search words.
const list = readFileSync(path.join(WEB, "src/lib/categoryIconList.ts"), "utf8");
const categories = [...list.matchAll(/\["([^"]+)", \[([^\]]*)\]\]/g)].map(([, name, tags]) => ({ name, tags: [...tags.matchAll(/"([^"]+)"/g)].map((m) => m[1].toLowerCase()) }));

// Fluent's emoji: folder name -> { cldr, keywords, unicode, group }. Flags, skin-tone swatches and people are left out.
const meta = JSON.parse(readFileSync(path.join(cache, "fluent-meta.json"), "utf8"));
// Every emoji (for the checked-by-eye picks), and the ones the automatic rules may use.
const all = Object.entries(meta).map(([folder, m]) => ({ folder, cldr: String(m.cldr).toLowerCase(), keywords: (m.keywords ?? []).map((k) => String(k).toLowerCase()), unicode: String(m.unicode) }));
const emoji = Object.entries(meta)
  .filter(([, m]) => !["Flags", "Component", "People & Body", "Smileys & Emotion"].includes(m.group))
  .map(([folder, m]) => ({ folder, cldr: String(m.cldr).toLowerCase(), keywords: (m.keywords ?? []).map((k) => String(k).toLowerCase()), unicode: String(m.unicode) }));

const phrase = (name) => name.replace(/\(\d+\)$/, "").replace(/-/g, " ").trim();
// Strict on purpose: an emoji named like the category or one of its words, else one whose keywords hold the category's
// own name (the most specific: fewest keywords). Tags are never matched against keywords: that picked unrelated
// emoji (a banjo for headphones). DENY drops matches checked by eye and found wrong.
const DENY = new Set(["user", "smartphone", "oldschool-telephone", "padlock", "security-box", "image", "map", "tree", "gift", "sticky-notes", "safe-box", "speaker", "eggs", "glass", "necklace", "mixer"]);
// Where the rules pick a related but wrong emoji, the right one by its exact name (checked by eye).
const PICK = { box: "package", cake: "birthday cake", diamond: "gem stone", heart: "red heart", music: "musical note", rain: "cloud with rain", celebration: "party popper", ball: "soccer ball", milk: "glass of milk", clock: "alarm clock", tea: "teacup without handle", confetti: "confetti ball", "double-bed": "bed", piano: "musical keyboard", "school-backpack": "backpack", "school-bus": "bus", "raw-meat": "cut of meat", "fast-food": "hamburger", plane: "airplane", money: "dollar banknote", "money-bag2": "money bag", bills: "receipt" };
function match(category) {
  if (DENY.has(category.name)) return null;
  if (PICK[category.name]) {
    const picked = all.find((x) => x.cldr === PICK[category.name]);
    if (!picked) throw new Error(`PICK for ${category.name}: no emoji named "${PICK[category.name]}" in Fluent's metadata`);
    return { e: picked, by: "checked by eye" };
  }
  const phrases = [phrase(category.name), ...category.tags];
  for (const p of phrases) { const e = emoji.find((x) => x.cldr === p); if (e) return { e, by: `name "${p}"` }; }
  const own = phrase(category.name);
  const byKeyword = emoji.filter((x) => x.keywords.includes(own)).sort((a, b) => a.keywords.length - b.keywords.length || a.cldr.length - b.cldr.length);
  return byKeyword[0] ? { e: byKeyword[0], by: `keyword "${own}"` } : null;
}

// Emoji code without the variation selector, Twemoji's file style (1f6d2, 2764, 1f468-200d-1f373).
const codeOf = (unicode) => unicode.split(/[ -]/).filter((c) => c && c !== "fe0f").join("-");

const map = {}, why = {};
for (const category of categories) {
  const hit = match(category);
  if (hit) { map[category.name] = codeOf(hit.e.unicode); why[category.name] = `${hit.e.cldr} (${hit.by})`; }
}
const codes = [...new Set(Object.values(map))];
const folderOf = Object.fromEntries(all.map((e) => [codeOf(e.unicode), e.folder]));

const tree = JSON.parse(readFileSync(path.join(cache, "fluent-tree.json"), "utf8")).tree.map((e) => e.path);
const fluentPath = (folder, style, ext) => tree.find((p) => new RegExp(`^assets/${folder.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}/(Default/)?${style}/[^/]+\\.${ext}$`).test(p));

const PACKS = {
  "fluent-flat": (code) => ({ url: fluentUrl(folderOf[code], "Flat", "svg"), ext: "svg" }),
  "fluent-color": (code) => ({ url: fluentUrl(folderOf[code], "Color", "svg"), ext: "svg" }),
  "fluent-high-contrast": (code) => ({ url: fluentUrl(folderOf[code], "High Contrast", "svg"), ext: "svg" }),
  "fluent-3d": (code) => ({ url: fluentUrl(folderOf[code], "3D", "png"), ext: "png" }),
  "noto": (code) => ({ url: `https://raw.githubusercontent.com/googlefonts/noto-emoji/main/2D/svg/emoji_u${code.replace(/-/g, "_")}.svg`, ext: "svg" }),
  "twemoji": (code) => ({ url: `https://raw.githubusercontent.com/jdecked/twemoji/main/assets/svg/${code}.svg`, ext: "svg" }),
};
function fluentUrl(folder, style, ext) {
  const p = folder && fluentPath(folder, style, ext);
  return p ? `https://raw.githubusercontent.com/microsoft/fluentui-emoji/main/${p.split("/").map(encodeURIComponent).join("/")}` : null;
}

// An SVG shown with <img> can't run script, but none is accepted anyway, nor anything that loads from elsewhere.
const safeSvg = (text) => text.includes("<svg") && !/<script|\son\w+\s*=|javascript:|<foreignObject|(?:xlink:)?href\s*=\s*["'](?!#)|url\(\s*["']?(?!#)|@import/i.test(text);

// 1. Download everything into the cache first; any failure stops the run before a published folder is touched.
const failed = [];
for (const [pack, source] of Object.entries(PACKS)) {
  const downloads = path.join(cache, "files", pack);
  mkdirSync(downloads, { recursive: true });
  for (const code of codes) {
    const { url, ext } = source(code);
    if (!url) continue; // the source has no such emoji: the category keeps Classic in this pack
    const raw = path.join(downloads, `${code}.${ext}`);
    if (existsSync(raw)) continue;
    const res = await fetch(url).catch(() => null);
    if (!res?.ok) { failed.push(`${pack}/${code} (${res?.status ?? "no response"})`); continue; }
    writeFileSync(raw, Buffer.from(await res.arrayBuffer()));
  }
}
if (failed.length) {
  console.error(`Download failed, nothing published; run again: ${failed.join(", ")}`);
  process.exit(1);
}

// 2. Publish: each pack folder is replaced by this run's checked files.
const available = {};
const rejected = [];
for (const [pack, source] of Object.entries(PACKS)) {
  available[pack] = [];
  const downloads = path.join(cache, "files", pack);
  const out = path.join(WEB, "public", "category-packs", pack);
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  for (const code of codes) {
    const { url, ext } = source(code);
    const raw = path.join(downloads, `${code}.${ext}`);
    if (!url || !existsSync(raw)) continue;
    if (ext === "svg") {
      if (!safeSvg(readFileSync(raw, "utf8"))) { rejected.push(`${pack}/${code}`); continue; }
      copyFileSync(raw, path.join(out, `${code}.svg`));
    } else {
      await sharp(raw).resize(96, 96, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } }).webp({ quality: 82 }).toFile(path.join(out, `${code}.webp`));
    }
    available[pack].push(code);
  }
}

const manifest = { generated: new Date().toISOString().slice(0, 10), map, available };
writeFileSync(path.join(WEB, "src/lib/categoryPacks.json"), JSON.stringify(manifest, null, 1) + "\n");
// The Flutter app bundles the same files (pubspec.yaml lists each pack folder) and reads the same manifest. Fluent
// Color's SVGs shade with SVG filters, which flutter_svg doesn't draw, so the phone gets them as 96px WebP instead.
const RASTER_ON_PHONE = new Set(["fluent-color"]);
for (const pack of [...Object.keys(PACKS), "licences"]) {
  const from = path.join(WEB, "public", "category-packs", pack), to = path.join(MOBILE, "assets", "category-packs", pack);
  rmSync(to, { recursive: true, force: true });
  mkdirSync(to, { recursive: true });
  for (const file of readdirSync(from)) {
    if (RASTER_ON_PHONE.has(pack) && file.endsWith(".svg")) {
      await sharp(path.join(from, file), { density: 300 }).resize(96, 96, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } }).webp({ quality: 85 }).toFile(path.join(to, file.replace(/\.svg$/, ".webp")));
    } else copyFileSync(path.join(from, file), path.join(to, file));
  }
}
writeFileSync(path.join(MOBILE, "assets", "category-packs", "manifest.json"), JSON.stringify(manifest) + "\n");
writeFileSync(path.join(cache, "matches.txt"), categories.map((c) => `${c.name}\t${why[c.name] ?? "-- no match (keeps Classic)"}`).join("\n") + "\n");
console.log(`matched ${Object.keys(map).length}/${categories.length} categories to ${codes.length} emoji`);
for (const [pack, list] of Object.entries(available)) console.log(`${pack}: ${list.length} files`);
if (rejected.length) console.log(`rejected (unsafe SVG): ${rejected.join(", ")}`);
console.log(`matches written to ${path.join(cache, "matches.txt")}`);
