// Client-side image pre-processing for receipt uploads
// Downscales large photos to a max-width of 1200px using HTML5 Canvas to prevent memory crashes
// and convert iOS HEIC photos to WebP/JPEG before upload.

export async function downscaleReceipt(
  file: File | Blob,
  fileName = "receipt.jpg",
  maxWidth = 1200
): Promise<Blob> {
  let imageFile: Blob = file;

  // 1. Check for HEIC format and convert if on client
  const isHeic =
    (file instanceof File && file.name.toLowerCase().endsWith(".heic")) ||
    file.type === "image/heic" ||
    file.type === "image/heif";

  if (isHeic && typeof window !== "undefined") {
    try {
      // Dynamic import to keep bundle small
      const heic2anyModule = await import("heic2any").catch(() => null);
      if (heic2anyModule?.default) {
        const converted = await heic2anyModule.default({
          blob: file,
          toType: "image/jpeg",
          quality: 0.85,
        });
        imageFile = Array.isArray(converted) ? converted[0] : converted;
      }
    } catch {
      // Fallback to original blob if heic2any conversion fails
      imageFile = file;
    }
  }

  // 2. Downscale using HTML5 Canvas
  if (typeof window === "undefined") return imageFile;

  return new Promise((resolve, reject) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(imageFile);
    img.src = objectUrl;

    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      let { width, height } = img;

      if (width > maxWidth) {
        height = Math.round((height * maxWidth) / width);
        width = maxWidth;
      }

      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;

      const ctx = canvas.getContext("2d");
      if (!ctx) {
        return resolve(imageFile); // Fallback to original if canvas fails
      }

      ctx.drawImage(img, 0, 0, width, height);

      // Prefer WebP with fallback to JPEG
      canvas.toBlob(
        (blob) => {
          if (blob) {
            resolve(blob);
          } else {
            resolve(imageFile);
          }
        },
        "image/webp",
        0.82
      );
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(imageFile); // Safe fallback
    };
  });
}

