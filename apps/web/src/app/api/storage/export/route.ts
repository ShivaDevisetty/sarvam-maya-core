import { audit } from "@/lib/audit";
import { dataOwnerOf } from "@/lib/auth";
import { exportStream } from "@/lib/storage/exportImport";
import { storageUser } from "@/lib/storage/guard";

export const runtime = "nodejs";
export const maxDuration = 300; // with files included, every file is streamed through

// GET /api/storage/export[?files=1] -> the export zip, streamed as it is built (a plain download link).
export async function GET(request: Request) {
  const auth = await storageUser();
  if (auth.error) return auth.error;
  const includeFiles = new URL(request.url).searchParams.get("files") === "1";
  await audit(auth.userId, "data-storage", "export.download", null, { includeFiles });
  const name = `sarvam-maya-core-export-${new Date().toISOString().slice(0, 10)}.zip`;
  return new Response(exportStream(includeFiles, await dataOwnerOf(auth.userId)), { headers: { "Content-Type": "application/zip", "Content-Disposition": `attachment; filename="${name}"`, "Cache-Control": "no-store" } });
}
