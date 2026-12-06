#!/usr/bin/env node
// Solar icons for the web and Flutter apps (ADR 0030), from one registry (src/components/icons/solar.registry.json) and
// one pinned dataset (@iconify-json/solar, a dev dependency: CC BY 4.0, 480 Design). Writes, for the icons the
// registry names only:
//   web     public/icons/solar/<style>.<hash>.svg   one sprite per style, a <symbol> per icon, read by AppIcon
//           src/components/icons/solarIcons.ts      the ids, sprite URLs, module hues and the Lucide-name map
//   Flutter ../mobile/assets/icons/solar/<style>.json   { id: svg body } per style, read by SarvixIcon
//           ../mobile/lib/theme/solar_icons.dart        SIcon.<id> constants and module hues
// The markup is Solar's own (paths, opacity), never edited; colour comes from currentColor where it's drawn.
// Run after editing the registry:  node scripts/make-solar-icons.mjs   (in apps/web)
// CI runs it with --check (npm run check:solar): it fails on an unknown Solar name, a missing style, a duplicate or
// unknown id, a version that isn't the pinned one, or a committed file that's out of date.
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";

const root = new URL("..", import.meta.url);
const at = (p) => new URL(p, root);
const check = process.argv.includes("--check");
const registry = JSON.parse(readFileSync(at("src/components/icons/solar.registry.json"), "utf8"));
const pkg = JSON.parse(readFileSync(at("node_modules/@iconify-json/solar/package.json"), "utf8"));
const data = JSON.parse(readFileSync(at("node_modules/@iconify-json/solar/icons.json"), "utf8"));
const problems = [];
const fail = (m) => problems.push(m);

if (pkg.version !== registry.source.version) fail(`@iconify-json/solar is ${pkg.version}, the registry pins ${registry.source.version}`);
const STYLES = registry.styles;
if (JSON.stringify(STYLES) !== JSON.stringify(["broken", "line-duotone", "linear", "outline", "bold", "bold-duotone"])) fail("the six Solar styles changed");
if (!STYLES.includes(registry.defaultStyle)) fail(`unknown default style ${registry.defaultStyle}`);

const ID = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/;
// An id becomes a Dart constant (SIcon.<camel>): never one of Dart's reserved words.
const DART_RESERVED = new Set("assert break case catch class const continue default do else enum extends false final finally for if in is new null rethrow return super switch this throw true try var void while with".split(" "));
const camel = (id) => id.replace(/-([a-z0-9])/g, (_, c) => c.toUpperCase());
const ids = Object.keys(registry.icons).sort();
for (const id of ids) {
  if (!ID.test(id)) fail(`id "${id}" isn't kebab-case`);
  if (DART_RESERVED.has(camel(id))) fail(`id "${id}" is a reserved word in Dart`);
}
// An icon in one style: Iconify aliases followed to the end (one with a transform would change the art: refused), a
// mask-needing drawing swapped for its listed fallback, and every icon 24 x 24.
const fallbacks = Object.fromEntries(Object.entries(registry.styleFallbacks ?? {}).filter(([k]) => !k.startsWith("$")));
function body(wanted) {
  let name = fallbacks[wanted] ?? wanted;
  for (let hops = 0; !data.icons[name] && data.aliases?.[name] && hops < 8; hops++) {
    const alias = data.aliases[name];
    if (["rotate", "hFlip", "vFlip"].some((k) => alias[k])) fail(`${name} is a transformed alias`);
    name = alias.parent;
  }
  const icon = data.icons[name];
  if (!icon) return null;
  if ((icon.width ?? data.width ?? 24) !== 24 || (icon.height ?? data.height ?? 24) !== 24) fail(`${name} isn't 24 x 24`);
  // Masks, gradients and ids don't survive an external sprite (<use>) or flutter_svg reliably.
  if (/url\(#|\sid=/.test(icon.body)) fail(`${wanted} draws through a mask or id: list a mask-free fallback in styleFallbacks or pick another icon`);
  return icon.body;
}
const bodies = Object.fromEntries(STYLES.map((s) => [s, {}]));
for (const id of ids) {
  const [base, pinned] = registry.icons[id].split("@");
  if (pinned && !STYLES.includes(pinned)) fail(`${id}: unknown style ${pinned}`);
  for (const style of STYLES) {
    const b = body(`${base}-${pinned ?? style}`);
    if (!b) fail(`${id}: Solar has no ${base}-${pinned ?? style}`);
    else bodies[style][id] = b;
  }
}
// Module hues index the category colours, the same list in both apps.
const PALETTE = (readFileSync(at("src/theme/palettes.ts"), "utf8").match(/export const CATEGORY_COLORS = \[([^\]]*)\]/)?.[1].match(/#[0-9A-Fa-f]{6}/g) ?? []).length;
const flutterPalette = (readFileSync(at("../mobile/lib/theme/palettes.dart"), "utf8").match(/const categoryColours = \[([\s\S]*?)\];/)?.[1].match(/Color\(0x/g) ?? []).length;
if (!PALETTE || PALETTE !== flutterPalette) fail(`the category colours differ: ${PALETTE} on the web, ${flutterPalette} in Flutter`);
for (const [id, hue] of Object.entries(registry.modules)) {
  if (!registry.icons[id]) fail(`module ${id} isn't an icon id`);
  if (!Number.isInteger(hue) || hue < 0 || hue >= PALETTE) fail(`module ${id}: palette index ${hue} is out of range (0-${PALETTE - 1})`);
}
for (const [name, id] of Object.entries(registry.lucide)) {
  if (!/^[A-Z][A-Za-z0-9]*$/.test(name)) fail(`lucide "${name}" isn't a component name`);
  if (!registry.icons[id]) fail(`lucide ${name} -> unknown id ${id}`);
}
if (problems.length) { console.error(problems.map((p) => `make-solar-icons: ${p}`).join("\n")); process.exit(1); }

const header = (by) => `Generated by apps/web/scripts/make-solar-icons.mjs from @iconify-json/solar ${pkg.version} (Solar by 480 Design, CC BY 4.0) and ${by}: don't edit by hand.`;
const files = new Map(); // relative path -> contents

// Web sprites, named by their content so a new set never meets a cached old one.
// One <symbol> per Solar picture: ids that share a picture (the payment rails, invoice and receipt) share it.
const symbolOf = Object.fromEntries(ids.map((id) => [id, registry.icons[id].replace("@", "--")]));
const symbols = [...new Set(Object.values(symbolOf))].sort();
const firstId = Object.fromEntries(ids.map((id) => [symbolOf[id], id]).reverse());
const spriteUrl = {};
for (const style of STYLES) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg"><!-- ${header("the registry")} -->\n${symbols.map((sym) => `<symbol id="${sym}" viewBox="0 0 24 24">${bodies[style][firstId[sym]]}</symbol>`).join("\n")}\n</svg>\n`;
  const hash = createHash("sha256").update(svg).digest("hex").slice(0, 10);
  spriteUrl[style] = `/icons/solar/${style}.${hash}.svg`;
  files.set(`public${spriteUrl[style]}`, svg);
}
const json = (v) => JSON.stringify(v);
files.set("src/components/icons/solarIcons.ts", `// ${header("solar.registry.json")}
export const ICON_STYLES = ${json(STYLES)} as const;
export type IconStyle = (typeof ICON_STYLES)[number];
export const DEFAULT_ICON_STYLE: IconStyle = ${json(registry.defaultStyle)};
export const SOLAR_IDS = ${json(ids)} as const;
export type SolarId = (typeof SOLAR_IDS)[number];
// One sprite per style; AppIcon draws <use href="<sprite>#<symbol>">.
export const SOLAR_SPRITES: Record<IconStyle, string> = ${json(spriteUrl)};
// Each id's <symbol> in the sprites (ids sharing a Solar picture share one).
export const SOLAR_SYMBOL: Record<SolarId, string> = ${json(symbolOf)};
// Places in the app: coloured by Icon colour (index into CATEGORY_COLORS, theme/palettes.ts).
export const MODULE_HUES: Partial<Record<SolarId, number>> = ${json(registry.modules)};
// components/icons/lucide.tsx: each Lucide-named export and the Solar id it draws.
export const LUCIDE_TO_SOLAR = ${json(registry.lucide)} as const satisfies Record<string, SolarId>;
`);

// The Lucide-named exports older code imports (MacControls rows, expense icons, Files): each draws its Solar id.
const lucideNames = Object.keys(registry.lucide).sort();
files.set("src/components/icons/lucide.tsx", `"use client";

// ${header("solar.registry.json (lucide)")}
// Lucide-named icons for code written against Lucide's API (size, color, className, aria-label): each draws the Solar
// icon the registry names, in the account's style (SolarSvg). lucide-react itself is no longer a dependency.
import { forwardRef, type ForwardRefExoticComponent, type RefAttributes, type SVGAttributes } from "react";
import { SolarSvg } from "./AppIcon";
import type { SolarId } from "./solarIcons";

export type LucideProps = Omit<SVGAttributes<SVGSVGElement>, "ref"> & { size?: number | string; color?: string; strokeWidth?: number | string; absoluteStrokeWidth?: boolean };
export type LucideIcon = ForwardRefExoticComponent<LucideProps & RefAttributes<SVGSVGElement>>;

function make(displayName: string, id: SolarId): LucideIcon {
  // Solar is drawn, not stroked: a caller's strokeWidth has nothing to change, so it's dropped.
  const Icon = forwardRef<SVGSVGElement, LucideProps>(function Icon({ size = 24, color, strokeWidth: _w, absoluteStrokeWidth: _a, style, ...rest }, ref) {
    return <SolarSvg ref={ref} icon={id} size={size} style={color ? { ...style, color } : style} {...rest} />;
  });
  Icon.displayName = displayName;
  return Icon;
}

${lucideNames.map((n) => `export const ${n} = make(${json(n)}, ${json(registry.lucide[n])});`).join("\n")}
`);

// Flutter: the same bodies per style, and the ids as constants.
for (const style of STYLES) files.set(`../mobile/assets/icons/solar/${style}.json`, `${json(Object.fromEntries(ids.map((id) => [id, bodies[style][id]])))}\n`);
files.set("../mobile/lib/theme/solar_icons.dart", `// ${header("solar.registry.json")}
// The icon ids (one per meaning); SarvixIcon (widgets/sarvix_icon.dart) draws them in the chosen style and colour.
// ignore_for_file: constant_identifier_names
abstract final class SIcon {
${ids.map((id) => `  static const ${camel(id)} = '${id}';`).join("\n")}
}

/// Solar's six styles, in the order Settings › Appearance offers them, and the default.
const solarStyles = <String>${json(STYLES).replaceAll('"', "'")};
const defaultSolarStyle = '${registry.defaultStyle}';

/// Places in the app, coloured by Icon colour (index into categoryColours).
const moduleHues = <String, int>{${Object.entries(registry.modules).map(([k, v]) => `'${k}': ${v}`).join(", ")}};
`);

const stale = [];
for (const [path, contents] of files) {
  const url = at(path);
  const current = existsSync(url) ? readFileSync(url, "utf8") : null;
  if (current === contents) continue;
  if (check) stale.push(path);
  else { mkdirSync(new URL(".", url), { recursive: true }); writeFileSync(url, contents); }
}
// Sprites from an earlier set: gone with it.
const spriteDir = at("public/icons/solar/");
const wanted = new Set(Object.values(spriteUrl).map((u) => u.split("/").pop()));
for (const f of existsSync(spriteDir) ? readdirSync(spriteDir) : []) {
  if (wanted.has(f)) continue;
  if (check) stale.push(`public/icons/solar/${f} (left over)`);
  else rmSync(new URL(f, spriteDir));
}
if (stale.length) { console.error(`make-solar-icons: out of date, run node scripts/make-solar-icons.mjs:\n  ${stale.join("\n  ")}`); process.exit(1); }
const kb = (s) => `${(Buffer.byteLength(s) / 1024).toFixed(1)} KB`;
console.log(`solar icons: ${ids.length} ids x ${STYLES.length} styles from @iconify-json/solar ${pkg.version}; sprite ${registry.defaultStyle} ${kb(files.get(`public${spriteUrl[registry.defaultStyle]}`))}${check ? ", up to date" : ", written"}`);
