"use client";

// Text from a photo, in the browser (Tesseract.js, Apache-2.0). The engine and English data are served by the app
// from /tesseract (copied by scripts/copy-tesseract.cjs), so the image never leaves the device and no CDN is involved.
// The library (~70 KB) loads only when someone scans.

export async function recognize(image: File, onProgress?: (fraction: number) => void): Promise<string> {
  // Pre-process: downscale (<1600px) and convert iPhone HEIC/HEIF before feeding to Tesseract OCR
  const { optimizeReceiptImage } = await import("./imageOptimizer");
  const optimized = await optimizeReceiptImage(image, {
    maxWidth: 1600,
    maxHeight: 1600,
    quality: 0.85,
  });
  const input: Blob = optimized.blob;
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
