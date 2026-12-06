#!/usr/bin/env node
// npm run check:icons (ADR 0030): interface icons come only from the Solar registry (solar.registry.json), drawn by
// AppIcon / the lucide.tsx shim on the web and SarvixIcon in Flutter. This fails on another icon family or a bypass:
//   web      an import of lucide-react, react-icons, heroicons, @material-design-icons, @mui/icons-material, @tabler,
//            phosphor or iconify at run time; an inline <svg> in a file not listed in SVG_EXCEPTIONS below
//   Flutter  Material Icons (Icons.x) or Cupertino icons, an Icon() widget, or the retired Two-colour DuoIcon
// Exceptions are the things that aren't interface icons: brand logos, charts, illustrations and artwork, and the
// animated controls whose moving parts a still icon can't draw. Add one only with its reason.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const web = fileURLToPath(new URL("../src/", import.meta.url));
const mobile = fileURLToPath(new URL("../../mobile/lib/", import.meta.url));

const SVG_EXCEPTIONS = {
  "components/icons/AppIcon.tsx": "the Solar wrapper itself (<svg><use>)",
  "components/icons/ModuleIcon.tsx": "illustrated, animated module tiles (artwork)",
  "app/(dashboard)/tasks/page.tsx": "the day's progress ring (a chart)",
  "components/banking/FlipCreditCard.tsx": "card network logos on the card art",
  "components/banking/InteractiveWallet.tsx": "wallet artwork",
  "components/brand/AuthIllustration.tsx": "sign-in illustration",
  "components/buddy/Buddy.tsx": "the Home mascot (artwork)",
  "components/expenses/CashFlowForecastCard.tsx": "a chart",
  "components/expenses/charts.tsx": "charts",
  "components/files/CategoryView.tsx": "the file-type badge (artwork with the extension)",
  "components/files/FxButtons.tsx": "animated controls: the bin lid and download arrow move (a still icon can't)",
  "components/files/RecordsIcon.tsx": "illustrated Records tile (artwork)",
  "components/files/UploadProgress.tsx": "upload progress ring and its animated arrow",
  "components/fitness/HealthTrendCard.tsx": "a chart",
  "components/journey/RealmMap.tsx": "the Living Realm map (illustration)",
  "components/settings/ContactPanel.tsx": "contact illustration",
  "components/Sidebar.tsx": "the Muse mark (brand)",
  "components/ui/charts/CategoryPieChart.tsx": "a chart",
  "components/ui/charts/Sparkline.tsx": "a chart",
  "components/ui/charts/SpendingLineChart.tsx": "a chart",
  "components/ui/Sparkline.tsx": "a chart",
  "components/UsedReposView.tsx": "the GitHub logo (brand) and a gradient definition",
};
const WEB_FAMILIES = /(?:from\s+|import\(\s*|require\(\s*)["'](lucide-react|react-icons[^"']*|@heroicons\/[^"']+|@material-design-icons\/[^"']+|@mui\/icons-material[^"']*|@tabler\/icons[^"']*|@phosphor-icons\/[^"']+|@iconify\/[^"']+|@iconify-json\/[^"']+)["']/;
const FLUTTER = [
  [/(?<![A-Za-z_.])Icons\.[a-z]/, "Material Icons"],
  [/CupertinoIcons\./, "Cupertino icons"],
  [/(?<![A-Za-z_])Icon\(/, "an Icon() widget (use SarvixIcon)"],
  [/\bDuoIcon\b|duo_icons\.dart/, "the retired Two-colour icons"],
];

const walk = (dir, ext) => readdirSync(dir).flatMap((f) => {
  const p = join(dir, f);
  return statSync(p).isDirectory() ? walk(p, ext) : ext.test(f) ? [p] : [];
});
const problems = [];
for (const file of walk(web, /\.(tsx?|jsx?|mjs)$/)) {
  const rel = relative(web, file).replaceAll("\\", "/");
  const src = readFileSync(file, "utf8");
  const family = src.match(WEB_FAMILIES);
  if (family) problems.push(`web ${rel}: imports ${family[1]} (use AppIcon or components/icons/lucide)`);
  // Logic checks hold SVG as test data (upload sniffing, logo parsing), never drawn.
  if (/<svg[\s>]/.test(src) && !SVG_EXCEPTIONS[rel] && rel !== "components/icons/lucide.tsx" && !rel.endsWith(".check.ts")) problems.push(`web ${rel}: an inline <svg> (an icon goes through AppIcon; artwork, charts and logos are listed in SVG_EXCEPTIONS)`);
}
for (const rel of Object.keys(SVG_EXCEPTIONS)) {
  try { if (!/<svg[\s>]/.test(readFileSync(join(web, rel), "utf8"))) problems.push(`web ${rel}: listed in SVG_EXCEPTIONS but has no <svg>; drop the entry`); }
  catch { problems.push(`web ${rel}: listed in SVG_EXCEPTIONS but doesn't exist`); }
}
for (const file of walk(mobile, /\.dart$/)) {
  const rel = relative(mobile, file).replaceAll("\\", "/");
  if (rel === "widgets/sarvix_icon.dart" || rel === "theme/solar_icons.dart") continue;
  const lines = readFileSync(file, "utf8").split("\n");
  lines.forEach((line, i) => {
    if (/^\s*\/\//.test(line)) return;
    for (const [re, what] of FLUTTER) if (re.test(line)) problems.push(`flutter lib/${rel}:${i + 1}: ${what}`);
  });
}
if (problems.length) {
  console.error(`check:icons: ${problems.length} problem(s). Interface icons come from solar.registry.json (ADR 0030):\n  ${problems.join("\n  ")}`);
  process.exit(1);
}
console.log("check:icons: every interface icon is a Solar registry icon; the exceptions are artwork, charts and logos");
