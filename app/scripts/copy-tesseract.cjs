// Copies the Tesseract.js OCR engine and English data from node_modules into public/tesseract/, so the browser
// loads them from the Pi itself (scanning works offline; no CDN sees anything). Runs before `dev` and `build`.
// Output is git-ignored. Only the LSTM builds are copied (the default engine); the browser picks the fastest one.
const fs = require("fs");
const path = require("path");

const app = path.join(__dirname, "..");
const out = path.join(app, "public", "tesseract");
const files = [
  ["tesseract.js/dist/worker.min.js", "worker.min.js"],
  ...["", "simd-", "relaxedsimd-"].flatMap((v) => [`tesseract-core-${v}lstm.wasm.js`, `tesseract-core-${v}lstm.wasm`].map((f) => [`tesseract.js-core/${f}`, `core/${f}`])),
  ["@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz", "lang/eng.traineddata.gz"],
];

let copied = 0;
for (const [from, to] of files) {
  const src = path.join(app, "node_modules", from);
  const dest = path.join(out, to);
  if (!fs.existsSync(src)) { console.warn(`copy-tesseract: missing ${from} (run npm install)`); continue; }
  if (fs.existsSync(dest) && fs.statSync(dest).size === fs.statSync(src).size) continue;
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.copyFileSync(src, dest);
  copied += 1;
}
if (copied) console.log(`copy-tesseract: ${copied} file(s) into public/tesseract`);
