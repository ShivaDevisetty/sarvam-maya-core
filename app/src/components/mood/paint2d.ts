// Painted-look helpers for the 2D worlds, ported from docs/reference/mood-worlds.html.
// A Surface is the 2D canvas context plus its CSS-pixel size; the engine updates W/H on resize.
import { TAU, lerp } from "./threeKit";

export type Surface = { g: CanvasRenderingContext2D; W: number; H: number };

export const R = (a: number, b: number) => a + Math.random() * (b - a);

export function vgrad(s: Surface, stops: [number, string][], y0: number, y1: number) {
  const gr = s.g.createLinearGradient(0, y0, 0, y1);
  stops.forEach(([o, c]) => gr.addColorStop(o, c));
  return gr;
}

export function skyFill(s: Surface, stops: [number, string][], y1 = s.H) {
  s.g.fillStyle = vgrad(s, stops, 0, y1);
  s.g.fillRect(0, 0, s.W, y1);
}

// Soft radial light. c is "r,g,b".
export function glowAt(s: Surface, x: number, y: number, r: number, c: string, a: number) {
  if (r <= 0) return;
  const gr = s.g.createRadialGradient(x, y, 0, x, y, r);
  gr.addColorStop(0, `rgba(${c},${a})`); gr.addColorStop(1, `rgba(${c},0)`);
  s.g.fillStyle = gr; s.g.fillRect(x - r, y - r, r * 2, r * 2);
}

export type RidgeFn = (x: number) => number;
export function mkRidge(n: number): RidgeFn {
  const ph = Array.from({ length: n }, () => [R(0, TAU), R(0.5, 1)]);
  return (x) => { let sum = 0; ph.forEach(([p, a], i) => { sum += (Math.sin(x * (i + 1) * 2.1 + p) * a) / (i + 1); }); return sum; };
}

export function ridge(s: Surface, f: RidgeFn | null, base: number, amp: number, col: string) {
  const g = s.g;
  g.fillStyle = col; g.beginPath(); g.moveTo(0, s.H);
  for (let x = 0; x <= s.W + 6; x += 6) g.lineTo(x, base - (f ? f((x / s.W) * 3) * amp : 0));
  g.lineTo(s.W, s.H); g.closePath(); g.fill();
}

export function pine(s: Surface, x: number, y: number, h: number, col: string) {
  const g = s.g, w = h * 0.3;
  g.fillStyle = col; g.beginPath();
  for (let k = 0; k < 3; k++) { const by = y - h * k * 0.27, ww = w * (1 - k * 0.25); g.moveTo(x, by - h * 0.45); g.lineTo(x - ww, by); g.lineTo(x + ww, by); }
  g.fill(); g.fillRect(x - h * 0.025, y - h * 0.05, h * 0.05, h * 0.08);
}

export type Tree = { x: number; h: number };
export function mkForest(n: number, a: number, b: number, keep?: (x: number) => boolean): Tree[] {
  return Array.from({ length: n }, () => ({ x: Math.random(), h: R(a, b) })).filter((t) => !keep || keep(t.x)).sort((p, q) => p.x - q.x);
}
export function forestOn(s: Surface, arr: Tree[], f: RidgeFn | null, base: number, amp: number, scale: number, col: string) {
  for (const t of arr) pine(s, t.x * s.W, base - (f ? f(t.x * 3) * amp : 0) + 3, t.h * scale, col);
}

export type Cloud = { x: number; y: number; s: number; sp: number; p: number[][] };
export function mkClouds(n: number, a: number, b: number): Cloud[] {
  return Array.from({ length: n }, () => ({ x: Math.random(), y: R(a, b), s: R(0.6, 1.4), sp: R(0.004, 0.012), p: Array.from({ length: 7 }, () => [R(-1, 1), R(-0.25, 0.25), R(0.35, 0.7)]) }));
}
export function clouds(s: Surface, arr: Cloud[], t: number, col: string, a: number) {
  for (const c of arr) {
    const x = (((c.x + t * c.sp) % 1.3) - 0.15) * s.W, y = c.y * s.H, sz = c.s * Math.min(s.W, 900) * 0.09;
    for (const [dx, dy, r] of c.p) glowAt(s, x + dx * sz * 1.6, y + dy * sz, r * sz * 1.4, col, a);
  }
}

export type Bird = { x: number; y: number; s: number; sp: number; ph: number };
export function mkBirds(n: number): Bird[] {
  return Array.from({ length: n }, () => ({ x: Math.random(), y: R(0.12, 0.4), s: R(0.6, 1.2), sp: R(0.012, 0.025), ph: R(0, TAU) }));
}
export function birds(s: Surface, arr: Bird[], t: number, col: string, flap = 7) {
  const g = s.g;
  g.strokeStyle = col; g.lineWidth = 1.6; g.lineCap = "round";
  for (const b of arr) {
    const x = (((b.x + t * b.sp) % 1.2) - 0.1) * s.W, y = b.y * s.H + Math.sin(t * 0.8 + b.ph) * 8, sz = b.s * 9, w = Math.sin(t * flap + b.ph) * sz * 0.6;
    g.beginPath(); g.moveTo(x - sz, y - w);
    g.quadraticCurveTo(x - sz * 0.4, y - w * 0.2 - 2, x, y); g.quadraticCurveTo(x + sz * 0.4, y - w * 0.2 - 2, x + sz, y - w); g.stroke();
  }
}

export type Star = { x: number; y: number; r: number; p: number };
export function mkStars(n: number, ymax: number): Star[] {
  return Array.from({ length: n }, () => ({ x: Math.random(), y: Math.random() * ymax, r: R(0.4, 1.5), p: R(0, TAU) }));
}
export function stars(s: Surface, arr: Star[], t: number, a: number) {
  const g = s.g;
  g.fillStyle = "#fff";
  for (const st of arr) { g.globalAlpha = a * (0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * 1.3 + st.p))); g.fillRect(st.x * s.W, st.y * s.H, st.r, st.r); }
  g.globalAlpha = 1;
}

export function rays(s: Surface, x: number, y: number, n: number, c: string, a: number, t: number) {
  const g = s.g;
  g.globalCompositeOperation = "lighter"; g.fillStyle = `rgba(${c},${a})`;
  for (let i = 0; i < n; i++) { const an = (i / n) * TAU + t * 0.02; g.beginPath(); g.moveTo(x, y); g.arc(x, y, Math.max(s.W, s.H) * 1.2, an, an + 0.07); g.closePath(); g.fill(); }
  g.globalCompositeOperation = "source-over";
}

export function shimmer(s: Surface, x: number, y0: number, y1: number, c: string, a: number, t: number, wide = 0.8) {
  const g = s.g;
  g.globalCompositeOperation = "lighter";
  for (let i = 0; i < 80; i++) {
    const k = i / 80, yy = y0 + Math.pow(k, 1.4) * (y1 - y0), w = (14 + (yy - y0) * wide) * (0.3 + 0.7 * Math.abs(Math.sin(i * 12.9 + t * 1.8)));
    g.fillStyle = `rgba(${c},${a * (1 - k * 0.8)})`; g.fillRect(x - w / 2 + Math.sin(i + t) * 6, yy, w, 1.5);
  }
  g.globalCompositeOperation = "source-over";
}

export { TAU, lerp };

// ---- Figures (silhouettes and small props) used by the Nature and Spiritual 2D worlds ----

// k: 0 = head raised, 1 = head lowered to graze
export function deer(s: Surface, x: number, y: number, sz: number, k: number, col: string) {
  const g = s.g;
  g.fillStyle = col; g.strokeStyle = col; g.lineCap = "round";
  g.beginPath(); g.ellipse(x, y, 34 * sz, 13 * sz, 0, 0, TAU); g.fill(); g.lineWidth = 4 * sz;
  ([[-24, -2], [-16, 2], [18, 2], [26, -1]] as const).forEach(([dx, q]) => { g.beginPath(); g.moveTo(x + dx * sz, y + 6 * sz); g.lineTo(x + (dx + q) * sz, y + 42 * sz); g.stroke(); });
  const hx = x + lerp(42, 48, k) * sz, hy = y + lerp(-34, 26, k) * sz;
  g.lineWidth = 9 * sz; g.beginPath(); g.moveTo(x + 24 * sz, y - 5 * sz); g.lineTo(hx - 4 * sz, hy + lerp(6, -4, k) * sz); g.stroke();
  g.beginPath(); g.ellipse(hx, hy, 11 * sz, 6 * sz, lerp(0.35, 1.2, k), 0, TAU); g.fill();
  g.lineWidth = 2 * sz;
  [-1, 1].forEach((d) => { g.beginPath(); g.moveTo(hx - 3 * sz, hy - 4 * sz); g.lineTo(hx - (7 + d * 3) * sz, hy - 20 * sz); g.lineTo(hx - (13 + d * 6) * sz, hy - 28 * sz); g.moveTo(hx - (7 + d * 3) * sz, hy - 14 * sz); g.lineTo(hx + 2 * sz, hy - 22 * sz); g.stroke(); });
  g.beginPath(); g.ellipse(x - 34 * sz, y - 6 * sz, 5 * sz, 3 * sz, -0.5, 0, TAU); g.fill();
}

export function fish(s: Surface, x: number, y: number, sz: number, dir: number, c: string, t: number) {
  const g = s.g;
  g.save(); g.translate(x, y); g.scale(dir, 1); g.fillStyle = c;
  g.beginPath(); g.ellipse(0, 0, sz * 1.4, sz * 0.6, 0, 0, TAU); g.fill();
  const w = Math.sin(t * 8) * sz * 0.25;
  g.beginPath(); g.moveTo(-sz * 1.2, 0); g.lineTo(-sz * 2.1, -sz * 0.6 + w); g.lineTo(-sz * 2.1, sz * 0.6 + w); g.closePath(); g.fill();
  g.fillStyle = "rgba(0,20,30,.9)"; g.beginPath(); g.arc(sz * 0.8, -sz * 0.12, sz * 0.13, 0, TAU); g.fill();
  g.restore();
}

export function whale(s: Surface, x: number, y: number, sz: number, ang: number, col: string) {
  const g = s.g;
  g.save(); g.translate(x, y); g.rotate(ang); g.fillStyle = col;
  g.beginPath(); g.moveTo(-60 * sz, 0); g.bezierCurveTo(-20 * sz, -26 * sz, 40 * sz, -24 * sz, 72 * sz, -2 * sz); g.bezierCurveTo(44 * sz, 22 * sz, -20 * sz, 18 * sz, -60 * sz, 0); g.fill();
  g.beginPath(); g.moveTo(-58 * sz, -3 * sz); g.lineTo(-92 * sz, 0); g.lineTo(-58 * sz, 4 * sz); g.fill();
  g.beginPath(); g.moveTo(-90 * sz, 0); g.quadraticCurveTo(-104 * sz, -20 * sz, -112 * sz, -16 * sz); g.quadraticCurveTo(-100 * sz, -4 * sz, -90 * sz, 0);
  g.quadraticCurveTo(-100 * sz, 6 * sz, -112 * sz, 16 * sz); g.quadraticCurveTo(-104 * sz, 20 * sz, -90 * sz, 0); g.fill();
  g.beginPath(); g.moveTo(14 * sz, 10 * sz); g.quadraticCurveTo(0, 40 * sz, -16 * sz, 46 * sz); g.quadraticCurveTo(0, 30 * sz, 4 * sz, 12 * sz); g.fill();
  g.strokeStyle = "rgba(120,255,200,.35)"; g.lineWidth = 1.5;
  g.beginPath(); g.moveTo(-40 * sz, -12 * sz); g.bezierCurveTo(-10 * sz, -24 * sz, 40 * sz, -22 * sz, 70 * sz, -4 * sz); g.stroke();
  g.restore();
}

export function diya(s: Surface, x: number, y: number, sz: number, t: number, ph: number) {
  const g = s.g;
  glowAt(s, x, y - sz * 1.4, sz * 7, "255,170,60", 0.35);
  g.fillStyle = "#6a3416"; g.beginPath(); g.ellipse(x, y, sz * 1.4, sz * 0.6, 0, 0, Math.PI); g.fill(); g.fillRect(x - sz * 1.4, y - sz * 0.12, sz * 2.8, sz * 0.24);
  const f = 1 + 0.15 * Math.sin(t * 13 + ph) + 0.1 * Math.sin(t * 7.3 + ph * 2);
  g.fillStyle = "#ffc86b"; g.beginPath(); g.moveTo(x, y - sz * 2.4 * f); g.quadraticCurveTo(x + sz * 0.6, y - sz * 0.8, x, y - sz * 0.25); g.quadraticCurveTo(x - sz * 0.6, y - sz * 0.8, x, y - sz * 2.4 * f); g.fill();
  g.fillStyle = "#fff6d8"; g.beginPath(); g.ellipse(x, y - sz * 0.8, sz * 0.18, sz * 0.4, 0, 0, TAU); g.fill();
}

// Gopuram silhouette with two side shrines. Returns the y of the tower's top, for the flag.
export function temple(s: Surface, x: number, b: number, S: number, col: string) {
  const g = s.g;
  g.fillStyle = col; g.fillRect(x - S * 0.47, b - S * 0.03, S * 0.94, S * 0.03);
  [-1, 1].forEach((d) => {
    const mx = x + d * S * 0.28;
    g.fillStyle = col; g.fillRect(mx - S * 0.13, b - S * 0.14, S * 0.26, S * 0.11);
    g.beginPath(); g.moveTo(mx - S * 0.15, b - S * 0.14); g.lineTo(mx + S * 0.15, b - S * 0.14); g.lineTo(mx + S * 0.11, b - S * 0.18); g.lineTo(mx - S * 0.11, b - S * 0.18); g.fill();
    g.beginPath(); g.moveTo(mx - S * 0.055, b - S * 0.18); g.quadraticCurveTo(mx - S * 0.05, b - S * 0.3, mx, b - S * 0.32); g.quadraticCurveTo(mx + S * 0.05, b - S * 0.3, mx + S * 0.055, b - S * 0.18); g.fill();
    g.fillRect(mx - S * 0.004, b - S * 0.35, S * 0.008, S * 0.04); g.beginPath(); g.arc(mx, b - S * 0.335, S * 0.01, 0, TAU); g.fill();
    g.fillStyle = "rgba(255,170,90,.28)"; for (let k = 0; k < 5; k++) g.fillRect(mx - S * 0.11 + k * S * 0.05, b - S * 0.11, S * 0.025, S * 0.08);
  });
  g.fillStyle = col;
  let w = S * 0.26, y = b - S * 0.03;
  g.fillRect(x - w / 2, y - S * 0.1, w, S * 0.1);
  g.fillStyle = "rgba(255,190,110,.45)"; g.beginPath(); g.moveTo(x - S * 0.025, y); g.lineTo(x - S * 0.025, y - S * 0.05); g.quadraticCurveTo(x, y - S * 0.08, x + S * 0.025, y - S * 0.05); g.lineTo(x + S * 0.025, y); g.fill();
  y -= S * 0.1;
  const hT = S * 0.052;
  for (let i = 0; i < 7; i++) {
    const w2 = w * 0.87;
    g.fillStyle = col; g.beginPath(); g.moveTo(x - w / 2, y); g.lineTo(x + w / 2, y); g.lineTo(x + w2 / 2, y - hT); g.lineTo(x - w2 / 2, y - hT); g.fill();
    g.fillStyle = "rgba(255,170,90,.22)"; g.fillRect(x - w / 2, y - 2, w, 2);
    for (let k = 1; k < 5; k++) { g.fillStyle = col; g.fillRect(x - w2 / 2 + (k * w2) / 5 - S * 0.006, y - hT - S * 0.012, S * 0.012, S * 0.012); }
    y -= hT; w = w2;
  }
  g.fillStyle = col; g.beginPath(); g.moveTo(x - w / 2 - S * 0.012, y); g.lineTo(x + w / 2 + S * 0.012, y); g.quadraticCurveTo(x + w / 2, y - S * 0.07, x, y - S * 0.075); g.quadraticCurveTo(x - w / 2, y - S * 0.07, x - w / 2 - S * 0.012, y); g.fill();
  [-1, 0, 1].forEach((k) => { const cx = x + k * w * 0.25, cy = y - S * 0.07 + Math.abs(k) * S * 0.012; g.beginPath(); g.ellipse(cx, cy - S * 0.012, S * 0.012, S * 0.014, 0, 0, TAU); g.fill(); g.fillRect(cx - S * 0.003, cy - S * 0.05, S * 0.006, S * 0.04); });
  return y - S * 0.13;
}
