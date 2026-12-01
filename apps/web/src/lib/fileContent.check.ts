// npm run check:filecontent: an upload is what it says it is (fileContent.ts, docs/pending.md P1-4).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { checkedType, contentProblem, HEAD_BYTES, inlineType } from "./fileContent";

const bytes = (...parts: (string | number[])[]) => new Uint8Array(parts.flatMap((p) => (typeof p === "string" ? [...p].map((c) => c.charCodeAt(0)) : p)));
const JPEG = bytes([0xff, 0xd8, 0xff, 0xe0], "..JFIF"), PNG = bytes([0x89], "PNG", [0x0d, 0x0a, 0x1a, 0x0a]);
const PDF = bytes("%PDF-1.7\n%..."), HTML = bytes("<!doctype html><script>alert(1)</script>"), EXE = bytes("MZ", [0x90, 0, 3]);
const ZIP = bytes("PK", [3, 4]), heif = (brand: string) => bytes([0, 0, 0, 0x18], "ftyp", brand, [0, 0, 0, 0]);

// The real thing passes, as each phone, scanner and browser saves it.
const good: [string, string, Uint8Array][] = [
  ["photo.jpg", "image/jpeg", JPEG], ["photo.JPG", "", JPEG], ["scan.jfif", "image/jpeg", JPEG], ["a.png", "image/png", PNG],
  ["a.gif", "image/gif", bytes("GIF89a")], ["a.webp", "image/webp", bytes("RIFF", [1, 2, 3, 4], "WEBPVP8 ")], ["a.bmp", "image/bmp", bytes("BM", [1, 2])],
  ["a.ico", "image/x-icon", bytes([0, 0, 1, 0, 1, 0])], ["a.avif", "image/avif", heif("avif")], ["IMG_1.HEIC", "", heif("heic")], ["IMG_2.heic", "image/heic", heif("mif1")],
  ["a.heif", "image/heif", heif("msf1")], ["logo.svg", "image/svg+xml", bytes([0xef, 0xbb, 0xbf], '<?xml version="1.0"?>\n<svg xmlns="x">')],
  ["logo.svg", "image/svg+xml", bytes("<!-- a long comment -->\n<!DOCTYPE svg PUBLIC>")],
  ["report.pdf", "application/pdf", PDF], ["report.pdf", "", bytes([0xef, 0xbb, 0xbf], "%PDF-1.4")], ["old.pdf", "application/pdf", bytes("x".repeat(900), "%PDF-1.2")],
  // A picture saved with another picture's ending is still a picture (browsers do this when saving from the web).
  ["saved.jpg", "image/jpeg", bytes("RIFF", [1, 2, 3, 4], "WEBPVP8 ")], ["saved.png", "image/png", JPEG], ["shared.heic", "image/heic", JPEG],
  // No usable ending: the browser's type decides, and the bytes agree with it.
  ["blob", "image/png", PNG], ["upload.tmp", "application/pdf", PDF],
];
for (const [name, type, head] of good) assert.equal(contentProblem(name, type, head), null, name);

// A renamed file is refused.
const bad: [string, string, Uint8Array][] = [
  ["invoice.pdf", "application/pdf", HTML], ["invoice.pdf", "application/pdf", EXE], ["invoice.pdf", "", ZIP], ["invoice.pdf", "application/pdf", JPEG],
  ["photo.jpg", "image/jpeg", HTML], ["photo.png", "image/png", EXE], ["photo.heic", "", bytes([0, 0, 0, 0x18], "ftypisom")], ["photo.webp", "image/webp", bytes("RIFF", [1, 2, 3, 4], "WAVEfmt ")],
  ["logo.svg", "image/svg+xml", HTML], ["logo.svg", "image/svg+xml", bytes("\n <HTML><body>")], ["logo.svg", "image/svg+xml", EXE],
  ["blob", "image/png", HTML], ["upload.tmp", "application/pdf", HTML], ["empty.pdf", "application/pdf", bytes()], ["empty.jpg", "image/jpeg", bytes()],
  ["late.pdf", "application/pdf", bytes("x".repeat(1100), "%PDF-1.2")],
];
for (const [name, type, head] of bad) assert.match(contentProblem(name, type, head) ?? "", new RegExp(`^${name.replace(".", "\\.")} isn't `), `${name}: refused`);

// Everything else is left alone: it's never shown inline, or is shown as plain text, sound or video.
for (const [name, type] of [["notes.txt", "text/plain"], ["page.html", "text/html"], ["a.zip", "application/zip"], ["a.docx", ""], ["clip.mp4", "video/mp4"], ["IMG.dng", "image/x-adobe-dng"], ["scan.tiff", "image/tiff"]]) {
  assert.equal(checkedType(name, type), null, name);
  assert.equal(contentProblem(name, type, HTML), null, name);
}
// Whatever is shown inline as a picture or PDF in a browser is a checked type: the two lists can't drift apart.
for (const ext of ["jpg", "jpeg", "jfif", "png", "gif", "webp", "avif", "svg", "bmp", "ico", "heic", "heics", "heif", "hif", "pdf"]) {
  assert.ok(inlineType(`a.${ext}`, ""), ext);
  assert.ok(checkedType(`a.${ext}`, ""), `${ext} is checked`);
}
assert.equal(inlineType("page.html", "text/html"), null);
assert.equal(inlineType("notes.txt", ""), "text/plain; charset=utf-8");
assert.equal(inlineType("a.zip", "application/zip"), null);
assert.ok(HEAD_BYTES >= 1029 && HEAD_BYTES <= 64 * 1024, "enough for a PDF's marker, small enough to read every time");

// Both ways in ask before anything is recorded, and a refused Drive file is deleted.
const route = (path: string) => readFileSync(join(__dirname, `../app/api/${path}/route.ts`), "utf8");
const finish = route("files/uploads/finish"), local = route("files");
assert.ok(finish.indexOf("contentProblem(") > 0 && finish.indexOf("contentProblem(") < finish.indexOf("await recordUpload("), "finish checks first");
const beforeVerdict = finish.slice(finish.indexOf("if (checkedType("), finish.indexOf("contentProblem(file"));
assert.doesNotMatch(beforeVerdict, /driveDelete/, "a read that fails never deletes the upload");
assert.match(finish.slice(finish.indexOf("contentProblem(")), /driveDelete\(drive, id\)/);
assert.ok(local.indexOf("contentProblem(") > 0 && local.indexOf("contentProblem(") < local.indexOf("await saveUpload("), "the multipart upload checks first");
assert.match(route("files/[id]"), /inlineType\(file\.fileName, file\.mimeType\)/);
console.log("file content: all checks pass");
