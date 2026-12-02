import type { StoredFile } from "@/components/files/FilePreview";

// Uploads from the browser into Files, for every page that adds files (Files, My IDs, Fitness, Net Worth, Spending).
// The server says where the bytes go (/api/files/uploads): straight to Google Drive, so a file never passes through
// a Vercel function (4.5 MB limit there), or, in development, a normal multipart POST to /api/files.
// Module pages then link the new file by its id.
export type UploadPlace = { category?: string; folder?: string | null; shelf?: "DOCUMENT" };
export type UploadResult = { ok: true; files: StoredFile[] } | { ok: false; error: string };

// XHR rather than fetch: only XHR reports upload progress.
function send(method: string, url: string, body: XMLHttpRequestBodyInit, onProgress: (loaded: number) => void, contentType?: string) {
  return new Promise<{ status: number; data: Record<string, unknown> | StoredFile[] | null }>((resolve) => {
    const request = new XMLHttpRequest();
    request.open(method, url);
    if (contentType) request.setRequestHeader("Content-Type", contentType);
    request.upload.onprogress = (event) => onProgress(event.loaded);
    request.onload = () => { let data = null; try { data = JSON.parse(request.responseText); } catch { /* not JSON */ } resolve({ status: request.status, data }); };
    request.onerror = () => resolve({ status: 0, data: { error: "Network problem. Check the connection and try again." } });
    request.send(body);
  });
}
const failed = (data: unknown, fallback: string): UploadResult => ({ ok: false, error: (data as { error?: string } | null)?.error ?? fallback });

export async function uploadFiles(files: File[], place: UploadPlace = {}, onProgress?: (fraction: number) => void): Promise<UploadResult> {
  const total = files.reduce((n, f) => n + f.size, 0) || 1;
  const report = (done: number) => onProgress?.(Math.min(1, done / total));
  const start = await fetch("/api/files/uploads", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...place, files: files.map((f) => ({ name: f.name, size: f.size, type: f.type })) }),
  }).then(async (r) => ({ ok: r.ok, data: await r.json().catch(() => null) }), () => ({ ok: false, data: null }));
  if (!start.ok) return failed(start.data, "Upload failed");

  if (start.data.mode === "local") {
    const body = new FormData();
    files.forEach((file) => body.append("files", file));
    if (place.category) body.append("category", place.category);
    if (place.folder) body.append("folder", place.folder);
    if (place.shelf) body.append("shelf", place.shelf);
    const res = await send("POST", "/api/files", body, report);
    return res.status >= 200 && res.status < 300 && Array.isArray(res.data) ? { ok: true, files: res.data } : failed(res.data, "Upload failed");
  }

  const uploads = start.data.uploads as { url: string }[];
  const saved: StoredFile[] = [];
  let done = 0;
  for (const [i, file] of files.entries()) {
    const put = await send("PUT", uploads[i].url, file, (loaded) => report(done + loaded), file.type || "application/octet-stream");
    const id = (put.data as { id?: string } | null)?.id;
    if (put.status < 200 || put.status >= 300 || !id) return failed(null, `${file.name} couldn't be uploaded to Google Drive`);
    // A 502 means it's in Drive but couldn't be read back to check yet: asked again twice, then it's reported.
    const ask = () => fetch("/api/files/uploads/finish", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id }) })
      .then(async (r) => ({ ok: r.ok, status: r.status, data: await r.json().catch(() => null) }), () => ({ ok: false, status: 0, data: null }));
    let finish = await ask();
    for (const wait of [2_000, 6_000]) {
      if (finish.status !== 502) break;
      await new Promise((resolve) => setTimeout(resolve, wait));
      finish = await ask();
    }
    if (!finish.ok) return failed(finish.data, `${file.name} couldn't be saved`);
    saved.push(finish.data as StoredFile);
    done += file.size;
    report(done);
  }
  return { ok: true, files: saved };
}
