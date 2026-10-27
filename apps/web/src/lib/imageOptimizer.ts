"use client";

// Client-side receipt and image downscaling engine.
// Proportions dimensions to max 1200px, converts iPhone HEIC/HEIF via heic-to,
// and exports compressed image/webp (<500 KB) before uploading to Cloudflare R2 / storage.

export interface OptimizeOptions {
  maxWidth?: number; // default 1200
  maxHeight?: number; // default 1200
  quality?: number; // default 0.82
  preferredFormat?: "image/webp" | "image/jpeg";
}

export interface OptimizeResult {
  blob: Blob;
  width: number;
  height: number;
  format: "image/webp" | "image/jpeg";
  originalSize: number;
  optimizedSize: number;
  compressionRatio: number;
}

/**
 * Optimizes an image File or Blob:
 * 1. Converts HEIC/HEIF iPhone formats via `heic-to/next`.
 * 2. Downscales dimensions to max 1200px proportionally on an HTML5 canvas.
 * 3. Encodes as compressed WebP (with JPEG fallback) at ~0.82 quality.
 */
export async function optimizeReceiptImage(
  fileOrBlob: File | Blob,
  options: OptimizeOptions = {}
): Promise<OptimizeResult> {
  const originalSize = fileOrBlob.size;
  const maxWidth = options.maxWidth ?? 1200;
  const maxHeight = options.maxHeight ?? 1200;
  const quality = options.quality ?? 0.82;
  const preferredFormat = options.preferredFormat ?? "image/webp";

  let inputBlob: Blob = fileOrBlob;

  // 1. Check for iPhone HEIC / HEIF format
  const isHeic =
    (fileOrBlob instanceof File && /\.(heic|heif)$/i.test(fileOrBlob.name)) ||
    /heic|heif/i.test(fileOrBlob.type);

  if (isHeic && typeof window !== "undefined") {
    try {
      // @ts-ignore - 'heic-to/next' is an exported subpath in package.json
      const { heicTo } = await import("heic-to/next");
      inputBlob = await heicTo({ blob: fileOrBlob, type: "image/jpeg", quality: 0.92 });
    } catch (err) {
      // If HEIC conversion fails, proceed with inputBlob as fallback
      console.warn("HEIC conversion failed, proceeding with original blob:", err);
    }
  }

  // If running in SSR or non-browser environment, return original blob
  if (typeof window === "undefined") {
    return {
      blob: inputBlob,
      width: 0,
      height: 0,
      format: (inputBlob.type === "image/webp" ? "image/webp" : "image/jpeg"),
      originalSize,
      optimizedSize: inputBlob.size,
      compressionRatio: 1,
    };
  }

  // 2. Load image into memory
  const img = new Image();
  const objectUrl = URL.createObjectURL(inputBlob);
  img.src = objectUrl;

  try {
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error("Failed to load image for downscaling"));
    });
  } catch {
    URL.revokeObjectURL(objectUrl);
    return {
      blob: inputBlob,
      width: 0,
      height: 0,
      format: "image/jpeg",
      originalSize,
      optimizedSize: inputBlob.size,
      compressionRatio: 1,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }

  // 3. Calculate proportional dimensions preserving aspect ratio
  let targetWidth = img.naturalWidth || img.width;
  let targetHeight = img.naturalHeight || img.height;

  if (targetWidth > maxWidth || targetHeight > maxHeight) {
    const widthRatio = maxWidth / targetWidth;
    const heightRatio = maxHeight / targetHeight;
    const scale = Math.min(widthRatio, heightRatio);
    targetWidth = Math.max(1, Math.round(targetWidth * scale));
    targetHeight = Math.max(1, Math.round(targetHeight * scale));
  }

  // 4. Draw to HTML5 Canvas
  const canvas = document.createElement("canvas");
  canvas.width = targetWidth;
  canvas.height = targetHeight;
  const ctx = canvas.getContext("2d");

  if (!ctx) {
    return {
      blob: inputBlob,
      width: targetWidth,
      height: targetHeight,
      format: "image/jpeg",
      originalSize,
      optimizedSize: inputBlob.size,
      compressionRatio: 1,
    };
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

  // 5. Export as WebP with JPEG fallback
  let exportedBlob = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob((b) => resolve(b), preferredFormat, quality);
  });

  let format: "image/webp" | "image/jpeg" = preferredFormat;

  if (!exportedBlob || exportedBlob.type !== preferredFormat) {
    format = "image/jpeg";
    exportedBlob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob((b) => resolve(b), "image/jpeg", quality);
    });
  }

  const finalBlob = exportedBlob || inputBlob;
  const optimizedSize = finalBlob.size;
  const compressionRatio = Math.round((1 - optimizedSize / originalSize) * 100) / 100;

  return {
    blob: finalBlob,
    width: targetWidth,
    height: targetHeight,
    format,
    originalSize,
    optimizedSize,
    compressionRatio,
  };
}

/**
 * Convenience wrapper returning an optimized File instance with updated extension and MIME type.
 */
export async function optimizeReceiptFile(
  file: File,
  options: OptimizeOptions = {}
): Promise<File> {
  const result = await optimizeReceiptImage(file, options);
  const ext = result.format === "image/webp" ? ".webp" : ".jpg";
  const cleanName = file.name.replace(/\.[^/.]+$/, "") + ext;
  return new File([result.blob], cleanName, { type: result.format });
}

