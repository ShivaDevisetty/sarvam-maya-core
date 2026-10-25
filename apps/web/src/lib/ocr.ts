"use client";

// Text from a photo, in the browser (Tesseract.js, Apache-2.0). The engine and English data are served by the app
// from /tesseract (copied by scripts/copy-tesseract.cjs), so the image never leaves the device and no CDN is involved.
// The library (~70 KB) loads only when someone scans.

const HEIC = /\.(heic|heif)$/i;

export async function recognize(image: File, onProgress?: (fraction: number) => void): Promise<string> {
  // iPhone photos: convert HEIC to JPEG first (heic-to, already used by Files).
  let input: Blob = image;
  if (HEIC.test(image.name) || /heic|heif/i.test(image.type)) {
    const { heicTo } = await import("heic-to/next");
    input = await heicTo({ blob: image, type: "image/jpeg", quality: 0.92 });
  }
  const { createWorker, OEM } = await import("tesseract.js");
  const worker = await createWorker("eng", OEM.LSTM_ONLY, {
    workerPath: "/tesseract/worker.min.js",
    corePath: "/tesseract/core",
    langPath: "/tesseract/lang",
    gzip: true,
    logger: (m) => { if (m.status === "recognizing text") onProgress?.(m.progress); },
  });
  try {
    const { data } = await worker.recognize(input);
    return data.text;
  } finally {
    await worker.terminate();
  }
}
