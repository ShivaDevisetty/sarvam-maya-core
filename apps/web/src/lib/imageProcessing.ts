import { optimizeReceiptImage } from "./imageOptimizer";

// Client-side image pre-processing for receipt uploads
// Downscales large photos to a max dimension of 1200px using HTML5 Canvas to prevent memory crashes
// and convert iOS HEIC photos to WebP/JPEG before upload.

export async function downscaleReceipt(
  file: File | Blob,
  _fileName = "receipt.jpg",
  maxWidth = 1200
): Promise<Blob> {
  const result = await optimizeReceiptImage(file, {
    maxWidth,
    maxHeight: maxWidth,
    quality: 0.82,
    preferredFormat: "image/webp",
  });
  return result.blob;
}

