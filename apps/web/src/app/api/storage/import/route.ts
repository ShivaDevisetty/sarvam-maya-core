import { audit } from "@/lib/audit";
import { dataOwnerOf } from "@/lib/auth";
import { applyImport, previewImport } from "@/lib/storage/exportImport";
import { json, storageUser } from "@/lib/storage/guard";

export const runtime = "nodejs";
export const maxDuration = 300;

// POST /api/storage/import (multipart { file })          -> a preview: what would be added (nothing changes yet)
// POST /api/storage/import?apply=1 (multipart { file })  -> adds every record that isn't here yet
// The page sends the same zip twice, so nothing is kept between the two calls. On Vercel a request body is at most
// 4.5 MB, which an export without files fits easily.
export async function POST(request: Request) {
  const auth = await storageUser();
  if (auth.error) return auth.error;
  const file = (await request.formData().catch(() => null))?.get("file");
  if (!(file instanceof File) || !/\.zip$/i.test(file.name)) return json({ error: "Choose an export .zip" }, 400);
  const bytes = Buffer.from(await file.arrayBuffer());
  try {
    if (new URL(request.url).searchParams.get("apply") !== "1") {
      const preview = await previewImport(bytes, await dataOwnerOf(auth.userId));
      await audit(auth.userId, "data-storage", "import.preview", file.name, { models: preview.models.length });
      return json(preview);
    }
    const result = await applyImport(bytes, await dataOwnerOf(auth.userId));
    await audit(auth.userId, "data-storage", "import.run", file.name, { added: Object.values(result).reduce((n, r) => n + r.added, 0) });
    return json({ result });
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : "Couldn't read that zip" }, 400);
  }
}
