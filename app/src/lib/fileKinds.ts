// The four Files shelves, shared by the Files API and page. A file's shelf comes from its name and MIME type;
// the database stores PHOTO | VIDEO | DOCUMENT | OTHER (archives are stored as OTHER).

export type FileKind = "PHOTO" | "VIDEO" | "DOCUMENT" | "ZIP";
export const FILE_KINDS: FileKind[] = ["PHOTO", "VIDEO", "DOCUMENT", "ZIP"];

// Every common format, including iPhone ones: HEIC/HEIF photos, ProRAW (.dng), Live Photo .mov, HEVC video.
const ARCHIVE = /\.(zip|zipx|7z|rar|tar|gz|tgz|bz2|tbz2|xz|txz|zst|lz|lzma|cab|iso|dmg)$/i;
const IMAGE = /\.(jpe?g|jfif|pjpeg|png|gif|webp|heic|heics|heif|hif|avif|svg|bmp|ico|tiff?|dng|raw|cr2|cr3|nef|arw|orf|rw2|raf|srw|psd)$/i;
const VIDEO = /\.(mp4|m4v|mov|qt|hevc|avi|mkv|webm|wmv|flv|3gp|3g2|mts|m2ts|mpe?g|ogv|vob|mxf)$/i;

// The shelf a stored file shows on. Usually worked out from its name and type (so archives, stored as OTHER, and older
// rows land right), but a file stored on the Documents shelf stays there even when it is an image: modules keep their
// uploads (ID photos, scanned reports, bank logos) there, and Vault shortcuts live there too.
export function shelfOf(file: { fileName: string; mimeType: string; category: string; providerPath?: string }): FileKind {
  if (file.category === "DOCUMENT" || file.providerPath?.startsWith("vault:")) return "DOCUMENT";
  return kindOf(file.fileName, file.mimeType);
}

export function kindOf(fileName: string, mimeType = ""): FileKind {
  if (ARCHIVE.test(fileName)) return "ZIP";
  if (mimeType.startsWith("image/") || IMAGE.test(fileName)) return "PHOTO";
  if (mimeType.startsWith("video/") || VIDEO.test(fileName)) return "VIDEO";
  return "DOCUMENT";
}

export const toStored = (kind: FileKind) => (kind === "ZIP" ? "OTHER" : kind) as "PHOTO" | "VIDEO" | "DOCUMENT" | "OTHER";

export const KIND_LABEL: Record<FileKind, { one: string; many: string }> = {
  PHOTO: { one: "photo", many: "Photos" },
  VIDEO: { one: "video", many: "Videos" },
  DOCUMENT: { one: "document", many: "Documents" },
  ZIP: { one: "archive", many: "Zips" },
};

// For <input accept>. Documents take anything that isn't a photo, video or archive, so no filter there.
export const KIND_ACCEPT: Record<FileKind, string | undefined> = {
  PHOTO: "image/*,.heic,.heics,.heif,.hif,.avif,.dng,.raw,.cr2,.cr3,.nef,.arw,.orf,.rw2,.raf,.srw,.tif,.tiff,.psd",
  VIDEO: "video/*,.mov,.qt,.hevc,.mkv,.avi,.wmv,.flv,.3gp,.3g2,.mts,.m2ts,.mpg,.mpeg,.ogv,.vob",
  DOCUMENT: undefined,
  ZIP: ".zip,.zipx,.7z,.rar,.tar,.gz,.tgz,.bz2,.tbz2,.xz,.txz,.zst,.lz,.lzma,.cab,.iso,.dmg",
};

// "report.pdf isn't a photo. Add it under Documents." or null when it fits.
export function mismatch(fileName: string, mimeType: string, wanted: FileKind) {
  const actual = kindOf(fileName, mimeType);
  return actual === wanted ? null : `${fileName} isn't ${wanted === "ZIP" ? "an archive" : `a ${KIND_LABEL[wanted].one}`}. Add it under ${KIND_LABEL[actual].many}.`;
}

// Text documents the browser can show as plain text.
export const TEXT_EXT = /\.(txt|md|csv|json|log|xml|yml|yaml|ini|tsv)$/i;
// iPhone photos. Safari shows them natively; other browsers convert them in the page (heic-to), see FilePreview.
export const HEIC_EXT = /\.(heic|heics|heif|hif)$/i;
// Photos and videos no browser can display (camera RAW, Photoshop, AVI...): shown with an icon and "Save to open".
export const NO_BROWSER_VIEW = /\.(dng|raw|cr2|cr3|nef|arw|orf|rw2|raf|srw|psd|tiff?|avi|wmv|flv|mts|m2ts|vob|mxf|mpe?g)$/i;
export const extensionOf = (fileName: string) => { const m = /\.([^.]+)$/.exec(fileName); return m ? m[1].toLowerCase() : ""; };
