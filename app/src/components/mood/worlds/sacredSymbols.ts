import type { WorldModule } from "../types";
import { R, glowAt } from "../paint2d";
import { TAU } from "../threeKit";

// About 3,200 gold particles flow from symbol to symbol every ~6.5 s: Om, Lotus, Trishul, Swastik (the Hindu
// form, with four dots), Diya, Sri Chakra. The symbol's name fades in below it. Symbols only, never figures.
type Draw = (x: CanvasRenderingContext2D) => void;

function rasterise(fn: Draw): number[][] {
  const c = document.createElement("canvas");
  c.width = c.height = 240;
  const x = c.getContext("2d")!;
  x.fillStyle = x.strokeStyle = "#fff"; x.lineCap = "round"; x.lineJoin = "round";
  fn(x);
  const d = x.getImageData(0, 0, 240, 240).data, pts: number[][] = [];
  for (let y = 0; y < 240; y += 3) for (let X = 0; X < 240; X += 3) if (d[(y * 240 + X) * 4 + 3] > 128) pts.push([(X - 120) / 120, (y - 120) / 120]);
  if (pts.length < 80) for (let i = 0; i < 300; i++) { const a = (i / 300) * TAU; pts.push([Math.cos(a) * 0.7, Math.sin(a) * 0.7]); }
  return pts;
}

const tri = (x: CanvasRenderingContext2D, b: number, a: number, hw: number, R0: number) => { x.beginPath(); x.moveTo(-hw * R0, b * R0); x.lineTo(hw * R0, b * R0); x.lineTo(0, a * R0); x.closePath(); x.stroke(); };

const SYMBOLS: [string, Draw][] = [
  ["Om", (x) => { x.textAlign = "center"; x.textBaseline = "middle"; x.font = 'bold 190px "Noto Sans Devanagari","Nirmala UI","Kohinoor Devanagari",serif'; x.fillText("ॐ", 120, 132); }],
  ["Lotus", (x) => {
    x.lineWidth = 7;
    for (let k = -3; k <= 3; k++) { x.save(); x.translate(120, 172); x.rotate(k * 0.36); x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(28, -60, 0, -122 + Math.abs(k) * 14); x.quadraticCurveTo(-28, -60, 0, 0); x.stroke(); x.restore(); }
    x.beginPath(); x.moveTo(40, 182); x.quadraticCurveTo(120, 214, 200, 182); x.stroke();
  }],
  ["Trishul", (x) => {
    x.lineWidth = 9; x.beginPath(); x.moveTo(120, 45); x.lineTo(120, 228); x.stroke();
    x.beginPath(); x.moveTo(60, 58); x.quadraticCurveTo(55, 132, 120, 137); x.quadraticCurveTo(185, 132, 180, 58); x.stroke();
    x.beginPath(); x.moveTo(120, 14); x.lineTo(106, 48); x.lineTo(134, 48); x.closePath(); x.fill();
    [60, 180].forEach((px) => { x.beginPath(); x.moveTo(px, 34); x.lineTo(px - 11, 62); x.lineTo(px + 11, 62); x.closePath(); x.fill(); });
    x.beginPath(); x.ellipse(120, 165, 15, 10, 0, 0, TAU); x.stroke();
  }],
  ["Swastik", (x) => {
    x.lineWidth = 13; x.beginPath();
    x.moveTo(120, 45); x.lineTo(120, 195); x.moveTo(45, 120); x.lineTo(195, 120);
    x.moveTo(120, 45); x.lineTo(195, 45); x.moveTo(195, 120); x.lineTo(195, 195); x.moveTo(120, 195); x.lineTo(45, 195); x.moveTo(45, 120); x.lineTo(45, 45);
    x.stroke();
    [[82, 82], [158, 82], [82, 158], [158, 158]].forEach(([a, b]) => { x.beginPath(); x.arc(a, b, 9, 0, TAU); x.fill(); });
  }],
  ["Diya", (x) => { x.beginPath(); x.ellipse(120, 160, 72, 30, 0, 0, Math.PI); x.fill(); x.fillRect(48, 154, 144, 9); x.beginPath(); x.moveTo(120, 50); x.quadraticCurveTo(152, 112, 120, 142); x.quadraticCurveTo(88, 112, 120, 50); x.fill(); }],
  ["Sri Chakra", (x) => {
    x.lineWidth = 4; x.translate(120, 120);
    [104, 96].forEach((r) => { x.beginPath(); x.arc(0, 0, r, 0, TAU); x.stroke(); });
    [[-0.8, 1], [-0.55, 0.72], [-0.33, 0.5], [-0.08, 0.28]].forEach(([b, a], i) => tri(x, b, a, Math.sqrt(1 - b * b) * (1 - i * 0.12), 86));
    [[0.8, -1], [0.56, -0.74], [0.34, -0.52], [0.12, -0.33], [-0.02, -0.18]].forEach(([b, a], i) => tri(x, b, a, Math.sqrt(1 - b * b) * (1 - i * 0.12), 86));
    x.beginPath(); x.arc(0, 0, 5, 0, TAU); x.fill();
  }],
];

const world: WorldModule = {
  kind: "2d",
  create({ s, quality }) {
    const sym = SYMBOLS.map(([n, fn]) => ({ n, pts: rasterise(fn) }));
    const particles = Array.from({ length: Math.round(3200 * Math.max(0.5, quality)) }, () => ({ x: Math.random() * s.W, y: Math.random() * s.H, tx: 0, ty: 0, j: [R(-1, 1), R(-1, 1)] }));
    let i = -1, nextSwitch = 0, shownAt = 0;

    return {
      draw(t, dt) {
        const { g, W, H } = s;
        if (t >= nextSwitch) {
          i = (i + 1) % sym.length; nextSwitch = t + 6.5; shownAt = t;
          const pts = sym[i].pts;
          particles.forEach((q, k) => { const p = pts[(k * 7) % pts.length]; q.tx = p[0]; q.ty = p[1]; q.x += R(-1, 1) * 40; q.y += R(-1, 1) * 40; });
        }
        const S = Math.min(W, H) * 0.33, cx = W / 2, cy = H * 0.46;
        g.fillStyle = "#07030a"; g.fillRect(0, 0, W, H);
        glowAt(s, cx, cy, Math.max(W, H) * 0.6, "120,30,40", 0.35);
        g.fillStyle = "rgba(255,200,110,.28)";
        for (let r = 0; r < 3; r++) { const rad = S * (1.25 + r * 0.1), n = 72; for (let k = 0; k < n; k++) { const a = (k / n) * TAU + t * 0.03 * (r % 2 ? 1 : -1); g.fillRect(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad, 1.6, 1.6); } }
        g.globalCompositeOperation = "lighter";
        glowAt(s, cx, cy, S * 0.9, "255,190,100", 0.18);
        const br = 1 + 0.02 * Math.sin(t * 1.4), follow = Math.min(1, dt * 3);
        g.fillStyle = "rgba(255,205,120,.75)";
        for (const q of particles) {
          const tx = cx + q.tx * S * br + q.j[0] * 1.2, ty = cy + q.ty * S * br + q.j[1] * 1.2;
          q.x += (tx - q.x) * follow; q.y += (ty - q.y) * follow;
          g.fillRect(q.x, q.y, 1.7, 1.7);
        }
        g.globalCompositeOperation = "source-over";
        const la = Math.min(1, (t - shownAt - 1) / 1) * Math.min(1, (nextSwitch - t) / 1);
        if (la > 0) {
          g.globalAlpha = la; g.fillStyle = "#f4e2c0";
          g.font = `600 ${Math.max(20, S * 0.13)}px "Cormorant Garamond",Georgia,serif`;
          g.textAlign = "center"; g.textBaseline = "top"; g.fillText(sym[i].n, cx, cy + S * 1.1);
          g.globalAlpha = 1;
        }
      },
    };
  },
};

export default world;
