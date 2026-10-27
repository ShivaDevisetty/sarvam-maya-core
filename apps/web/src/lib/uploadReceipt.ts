import { optimizeReceiptImage } from "./imageOptimizer";

export interface ReceiptUploadResult {
  publicUrl: string;
  key: string;
}

// Client-side utility: downscales the receipt image on an HTML5 canvas (<1200px WebP)
// and executes a direct HTTP PUT to Cloudflare R2 via pre-signed URL.
export async function uploadReceiptDirect(file: File): Promise<ReceiptUploadResult> {
  // 1. Client-side downscale & HEIC conversion (<1200px WebP/JPEG @ 0.82)
  const { blob: processedBlob, format } = await optimizeReceiptImage(file, {
    maxWidth: 1200,
    maxHeight: 1200,
    quality: 0.82,
    preferredFormat: "image/webp",
  });

  const ext = format === "image/webp" ? "webp" : "jpg";

  // 2. Request pre-signed upload URL
  const res = await fetch("/api/receipts/upload-url", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      filename: file.name.replace(/\.[^/.]+$/, "") + `.${ext}`,
      contentType: format,
    }),
  });

  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error || `Failed to get upload URL (${res.status})`);
  }

  const { uploadUrl, publicUrl, key, configured } = await res.json();

  // 3. Direct upload to Cloudflare R2
  if (configured && uploadUrl.startsWith("http")) {
    const uploadRes = await fetch(uploadUrl, {
      method: "PUT",
      headers: {
        "Content-Type": format,
      },
      body: processedBlob,
    });

    if (!uploadRes.ok) {
      throw new Error(`Direct R2 upload failed with status ${uploadRes.status}`);
    }

    return { publicUrl, key };
  }

  // Fallback: standard multipart form upload if R2 not configured
  const fd = new FormData();
  fd.append("file", processedBlob, `receipt.${ext}`);
  fd.append("folder", "receipts");

  const fallbackRes = await fetch("/api/files/uploads", {
    method: "POST",
    body: fd,
  });

  if (!fallbackRes.ok) {
    throw new Error("Receipt upload failed");
  }

  const data = await fallbackRes.json().catch(() => ({}));
  return {
    publicUrl: data.url || `/api/files/${data.id}`,
    key: data.id || key,
  };
}

