import assert from "node:assert/strict";
import { optimizeReceiptImage, optimizeReceiptFile } from "./imageOptimizer";

async function testImageOptimizer() {
  // Test 1: Function presence
  assert.equal(typeof optimizeReceiptImage, "function", "optimizeReceiptImage must be a function");
  assert.equal(typeof optimizeReceiptFile, "function", "optimizeReceiptFile must be a function");

  // Test 2: SSR / non-browser safety check
  // In Node environment without canvas, it should gracefully return the original blob without throwing
  const dummyBlob = new Blob(["mock image data"], { type: "image/jpeg" });
  const result = await optimizeReceiptImage(dummyBlob, { maxWidth: 1200, maxHeight: 1200 });

  assert.ok(result.blob, "Result must contain a blob");
  assert.equal(result.originalSize, dummyBlob.size, "Original size must match input");
  assert.equal(result.compressionRatio, 1, "Compression ratio is 1 when no downscale performed in SSR");

  console.log("imageOptimizer.check.ts: All assertions passed successfully!");
}

testImageOptimizer().catch((err) => {
  console.error("imageOptimizer check failed:", err);
  process.exit(1);
});

