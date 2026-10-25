// How a photo sits inside a round frame: zoom (1 = the photo just covers the circle) and position (x, y from -1 to
// 1 across the part that's outside the circle; 0 = centred). Kept in the URL fragment, e.g.
// "/api/files/abc?inline=1#z=1.60&x=-0.20&y=0.35", so the original file is never changed and no column is needed
// (the browser ignores the fragment when it loads the image).
export type Frame = { z: number; x: number; y: number };
export const CENTRED: Frame = { z: 1, x: 0, y: 0 };
export const MAX_ZOOM = 4;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export function parsePhoto(url: string): { src: string; frame: Frame } {
  const [src, hash = ""] = url.split("#");
  const p = new URLSearchParams(hash);
  const num = (k: string, d: number) => { const v = Number(p.get(k)); return p.has(k) && Number.isFinite(v) ? v : d; };
  return { src, frame: { z: clamp(num("z", 1), 1, MAX_ZOOM), x: clamp(num("x", 0), -1, 1), y: clamp(num("y", 0), -1, 1) } };
}

export function photoUrl(src: string, frame: Frame) {
  const plain = src.split("#")[0];
  if (frame.z === 1 && frame.x === 0 && frame.y === 0) return plain;
  return `${plain}#z=${frame.z.toFixed(2)}&x=${frame.x.toFixed(2)}&y=${frame.y.toFixed(2)}`;
}

// Size and offset of the image inside a square frame, in % of the frame, for a photo with this width/height ratio.
export function layout(aspect: number, frame: Frame) {
  const w = (aspect >= 1 ? aspect : 1) * 100 * frame.z;
  const h = (aspect >= 1 ? 1 : 1 / aspect) * 100 * frame.z;
  return { w, h, left: 50 - w / 2 + frame.x * ((w - 100) / 2), top: 50 - h / 2 + frame.y * ((h - 100) / 2) };
}

// The fragment the settings API accepts after a photo address.
export const FRAME_FRAGMENT = /^#z=\d(\.\d{1,2})?&x=-?[01](\.\d{1,2})?&y=-?[01](\.\d{1,2})?$/;
