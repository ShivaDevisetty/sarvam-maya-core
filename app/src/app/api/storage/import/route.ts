import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { audit } from "@/lib/audit";
import { dataOwnerOf } from "@/lib/auth";
import { startJob } from "@/lib/jobs";
import { IMPORT_DIR, previewImport } from "@/lib/storage/exportImport";
import { json, storageUser } from "@/lib/storage/guard";

// POST /api/storage/import
//   multipart { file }   -> keeps the zip for a day and returns a preview (nothing changes yet) + a token
//   JSON { token }       -> applies it as a background job (adds records that aren't here yet)
export async function POST(request: Request) {
  const auth = await storageUser();
  if (auth.error) return auth.error;
  if ((request.headers.get("content-type") ?? "").includes("multipart/form-data")) {
    const file = (await request.formData()).get("file");
    if (!(file instanceof File) || !/\.zip$/i.test(file.name)) return json({ error: "Choose an export .zip" }, 400);
    await mkdir(IMPORT_DIR, { recursive: true });
    const token = randomUUID();
    const dest = path.join(IMPORT_DIR, `${token}.zip`);
    await writeFile(dest, Buffer.from(await file.arrayBuffer()));
    try {
      const preview = await previewImport(dest);
      await audit(auth.userId, "data-storage", "import.preview", file.name, { models: preview.models.length });
      return json({ token, ...preview });
    } catch (e) {
      return json({ error: e instanceof Error ? e.message : "Couldn't read that zip" }, 400);
    }
  }
  const { token } = await request.json().catch(() => ({}));
  if (typeof token !== "string" || !/^[0-9a-f-]{36}$/.test(token)) return json({ error: "Upload the export first" }, 400);
  const job = await startJob("import", { zip: path.join(IMPORT_DIR, `${token}.zip`), ownerId: await dataOwnerOf(auth.userId) }, auth.userId);
  await audit(auth.userId, "data-storage", "import.run", null, { jobId: job.id });
  return json({ jobId: job.id }, 202);
}
