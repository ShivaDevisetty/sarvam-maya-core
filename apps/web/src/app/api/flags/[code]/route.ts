import { readFile } from "node:fs/promises";
import path from "node:path";
import { flagFile } from "@/lib/countries";

// GET /api/flags/PT -> Portugal's flag SVG from the bundled world-countries data (works offline; emoji flags
// don't render on Windows). Public static data, cached by the browser for a year.
export async function GET(_request: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const file = /^[A-Za-z]{2}$/.test(code) ? flagFile(code) : null;
  if (!file) return new Response("Not found", { status: 404 });
  try {
    const svg = await readFile(path.join(process.cwd(), "node_modules", "world-countries", "data", `${file}.svg`));
    return new Response(svg, { headers: { "Content-Type": "image/svg+xml", "Cache-Control": "public, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "sandbox" } });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
