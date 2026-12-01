// What an uploaded file may be shown as, and whether its first bytes agree (docs/pending.md P1-4). A name and the
// browser's type are only claims: something renamed to .pdf or .jpg is refused when it's uploaded. Relative imports only
// (check:filecontent).
import { extensionOf, TEXT_EXT } from "./fileKinds";

// What may be shown inside the browser (?inline=1). Everything else is always a download. Text documents are sent as
// text/plain, never as HTML, and every inline response except PDF is sandboxed, so an uploaded file can't run script.
// Browsers (and phones) sometimes upload with a generic type, so the extension decides when it's known. QuickTime
// (.mov, iPhone video) is sent as video/mp4 so Chrome and Edge try to play it; Safari plays either.
const INLINE_BY_EXT: Record<string, string> = {
  jpg: "image/jpeg", jpeg: "image/jpeg", jfif: "image/jpeg", png: "image/png", gif: "image/gif", webp: "image/webp", avif: "image/avif",
  svg: "image/svg+xml", bmp: "image/bmp", ico: "image/x-icon", heic: "image/heic", heics: "image/heic", heif: "image/heif", hif: "image/heif",
  mp4: "video/mp4", m4v: "video/mp4", mov: "video/mp4", qt: "video/mp4", hevc: "video/mp4", webm: "video/webm", mkv: "video/webm", ogv: "video/ogg", "3gp": "video/3gpp",
  mp3: "audio/mpeg", m4a: "audio/mp4", aac: "audio/aac", wav: "audio/wav", ogg: "audio/ogg", flac: "audio/flac", pdf: "application/pdf",
};
export function inlineType(fileName: string, mimeType: string) {
  if (TEXT_EXT.test(fileName)) return "text/plain; charset=utf-8";
  const byExt = INLINE_BY_EXT[extensionOf(fileName)];
  if (byExt) return byExt;
  if (/^(image|video|audio)\//.test(mimeType) || mimeType === "application/pdf") return mimeType;
  return null;
}

// The start of a file that is enough to tell (a PDF's marker may come up to 1,024 bytes in).
export const HEAD_BYTES = 4096;

// PDFs and the pictures browsers draw are checked. Camera raw, TIFF, video, sound and documents aren't: they can't be
// told reliably from a few bytes, and nothing runs them.
export function checkedType(fileName: string, mimeType: string): "pdf" | "svg" | "picture" | null {
  const type = inlineType(fileName, mimeType);
  if (type === "application/pdf") return "pdf";
  if (type === "image/svg+xml") return "svg";
  return type && /^image\/(jpeg|jpg|png|gif|webp|avif|bmp|x-icon|vnd\.microsoft\.icon|heic|heif)(-sequence)?$/.test(type) ? "picture" : null;
}

const HEIF_BRANDS = new Set(["avif", "avis", "heic", "heix", "heim", "heis", "hevc", "hevx", "mif1", "msf1"]);
// Any picture format will do: browsers save a WebP under .jpg, and phones share a JPEG as .heic.
function isPicture(head: Uint8Array, text: string) {
  return (head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff) || text.startsWith("\x89PNG\r\n\x1a\n") || /^GIF8[79]a/.test(text)
    || (text.startsWith("RIFF") && text.slice(8, 12) === "WEBP") || text.startsWith("BM") || /^\0\0[\x01\x02]\0/.test(text)
    || (text.slice(4, 8) === "ftyp" && HEIF_BRANDS.has(text.slice(8, 12))) || /^(II\*\0|MM\0\*)/.test(text);
}

// Why this file can't be added, or null. `head` is its first HEAD_BYTES (fewer if it's shorter).
export function contentProblem(fileName: string, mimeType: string, head: Uint8Array): string | null {
  const type = checkedType(fileName, mimeType);
  if (!type) return null;
  const text = Array.from(head.subarray(0, HEAD_BYTES), (b) => String.fromCharCode(b)).join("");
  if (type === "pdf") return text.slice(0, 1024 + 5).includes("%PDF-") ? null : `${fileName} isn't a PDF, so it wasn't added. Check the file and try again.`;
  if (type === "svg") {
    const start = text.replace(/^\xef\xbb\xbf/, "").trimStart();
    return start.startsWith("<") && !/^<(!doctype\s+html|html)/i.test(start) ? null : `${fileName} isn't an SVG picture, so it wasn't added. Check the file and try again.`;
  }
  return isPicture(head, text) ? null : `${fileName} isn't a picture, so it wasn't added. Check the file and try again.`;
}
