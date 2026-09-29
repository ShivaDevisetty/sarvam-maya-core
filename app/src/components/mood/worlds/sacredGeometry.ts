import type { WorldModule } from "../types";
import { TAU, ease, easeIO, fib, gauss, lerp } from "../threeKit";

// Particles start as stardust, form ॐ, ripple outward, then morph into a Sri Yantra (bhupura squares,
// circles, 16 and 8 petals, 4 upward and 5 downward triangles, bindu) that breathes and slowly turns.
type Path = { pts: number[][]; c: number[] };

function yantraPaths(): Path[] {
  const paths: Path[] = [];
  const poly = (pts: number[][], c: number[]) => paths.push({ pts, c });
  const circ = (r: number, c: number[], f?: (th: number) => number) => {
    const a: number[][] = [];
    for (let i = 0; i <= 256; i++) { const th = (i / 256) * TAU, rr = f ? f(th) : r; a.push([Math.cos(th) * rr, Math.sin(th) * rr]); }
    poly(a, c);
  };
  [1.12, 1.06].forEach((s) => poly([[-s, -s], [s, -s], [s, s], [-s, s], [-s, -s]], [1, 0.72, 0.3])); // bhupura
  [0.98, 0.93, 0.88].forEach((r) => circ(r, [1, 0.9, 0.7]));
  circ(0, [1, 0.6, 0.5], (th) => 0.72 + 0.14 * Math.pow(Math.abs(Math.sin(8 * th)), 0.6)); circ(0.72, [1, 0.6, 0.5]); // 16 petals
  circ(0, [1, 0.66, 0.45], (th) => 0.58 + 0.13 * Math.pow(Math.abs(Math.sin(4 * th)), 0.6)); circ(0.58, [1, 0.66, 0.45]); // 8 petals
  const R = 0.55;
  [[-0.8, 1], [-0.55, 0.72], [-0.33, 0.5], [-0.08, 0.28]].forEach(([b, a], i) => { const hw = Math.sqrt(1 - b * b) * (1 - i * 0.12); poly([[-hw * R, b * R], [hw * R, b * R], [0, a * R], [-hw * R, b * R]], [1, 0.58, 0.25]); });
  [[0.8, -1], [0.56, -0.74], [0.34, -0.52], [0.12, -0.33], [-0.02, -0.18]].forEach(([b, a], i) => { const hw = Math.sqrt(1 - b * b) * (1 - i * 0.12); poly([[-hw * R, b * R], [hw * R, b * R], [0, a * R], [-hw * R, b * R]], [1, 0.32, 0.3]); });
  return paths;
}

// ॐ as a point cloud, rasterised from the system's Devanagari font; a ring if no such font exists.
function omPoints(): number[][] {
  const om: number[][] = [];
  try {
    const c = document.createElement("canvas");
    c.width = c.height = 256;
    const g = c.getContext("2d")!;
    g.fillStyle = "#fff"; g.textAlign = "center"; g.textBaseline = "middle";
    g.font = 'bold 210px "Noto Sans Devanagari","Nirmala UI","Kohinoor Devanagari",serif';
    g.fillText("ॐ", 128, 140);
    const im = g.getImageData(0, 0, 256, 256).data;
    for (let y = 0; y < 256; y += 2) for (let x = 0; x < 256; x += 2) if (im[(y * 256 + x) * 4 + 3] > 128) om.push([(x - 128) / 128, -(y - 128) / 128]);
  } catch { /* fall through to the ring */ }
  if (om.length < 150) for (let i = 0; i < 400; i++) { const a = (i / 400) * TAU; om.push([Math.cos(a) * 0.6, Math.sin(a) * 0.6]); }
  return om;
}

const world: WorldModule = {
  kind: "3d",
  create({ kit, root, quality }) {
    const segs: [number[], number[], number, number[]][] = [];
    let tot = 0;
    for (const p of yantraPaths()) for (let i = 0; i < p.pts.length - 1; i++) {
      const a = p.pts[i], b = p.pts[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      segs.push([a, b, l, p.c]); tot += l;
    }
    const N = Math.round(15000 * Math.max(0.5, quality)), SC = 6.5;
    const d = kit.points(N, 0.055);
    root.add(d.pts);
    const Y = new Float32Array(N * 3), YC = new Float32Array(N * 3), O = new Float32Array(N * 3), S0 = new Float32Array(N * 3), dl = new Float32Array(N);
    let idx = 0;
    const bindu = 160;
    for (const [a, b, l, c] of segs) {
      const n = Math.round((l / tot) * (N - bindu));
      for (let k = 0; k < n && idx < N - bindu; k++) { const u = Math.random(); Y.set([lerp(a[0], b[0], u) * SC, lerp(a[1], b[1], u) * SC, 0], idx * 3); YC.set(c, idx * 3); idx++; }
    }
    while (idx < N) { Y.set([gauss() * 0.06, gauss() * 0.06, 0], idx * 3); YC.set([1, 1, 0.95], idx * 3); idx++; }
    const om = omPoints();
    for (let i = 0; i < N; i++) {
      const o = om[i % om.length];
      O.set([o[0] * 3.4 + gauss() * 0.03, o[1] * 3.4 + gauss() * 0.03, gauss() * 0.05], i * 3);
      const [x, y, z] = fib(Math.floor(Math.random() * N), N), r = 10 + Math.random() * 14;
      S0.set([x * r, y * r, z * r], i * 3); dl[i] = Math.random() * 0.35;
    }
    const rp = kit.points(Math.round(2400 * quality), 0.07);
    root.add(rp.pts);
    root.add(kit.glow(0xffd28a, 5, 0.5));
    const cOm = [1, 0.85, 0.55];

    return {
      update(t) {
        const br = 1 + 0.015 * Math.sin(t * 1.2);
        for (let i = 0; i < N; i++) {
          const p1 = ease((t - 0.2 - dl[i]) / 1.5), p2 = easeIO((t - 2.6 - dl[i]) / 1.8);
          for (let a = 0; a < 3; a++) { const j = i * 3 + a; d.pos[j] = lerp(lerp(S0[j], O[j], p1), Y[j] * (a < 2 ? br : 1), p2); }
          const b = p1 * (1 - p2) + p2;
          d.col[i * 3] = lerp(cOm[0], YC[i * 3], p2) * b; d.col[i * 3 + 1] = lerp(cOm[1], YC[i * 3 + 1], p2) * b; d.col[i * 3 + 2] = lerp(cOm[2], YC[i * 3 + 2], p2) * b;
        }
        d.g.attributes.position.needsUpdate = true; d.g.attributes.color.needsUpdate = true;
        // ripples out from the ॐ
        for (let i = 0; i < rp.n; i++) {
          const ring = i % 3, k = (((t - 1.6) * 0.22 + ring / 3) % 1 + 1) % 1, on = t > 1.6 ? 1 : 0, a = (i / rp.n) * TAU * 3, r = k * 10;
          rp.pos[i * 3] = Math.cos(a) * r; rp.pos[i * 3 + 1] = Math.sin(a) * r; rp.pos[i * 3 + 2] = 0;
          const b = on * Math.pow(1 - k, 2) * 0.6;
          rp.col[i * 3] = b; rp.col[i * 3 + 1] = b * 0.8; rp.col[i * 3 + 2] = b * 0.5;
        }
        rp.g.attributes.position.needsUpdate = true; rp.g.attributes.color.needsUpdate = true;
        root.rotation.z = Math.max(0, t - 4.4) * 0.02;
      },
      cameraAt: (_p, t) => [Math.sin(t * 0.06) * 1.2, -2 + Math.cos(t * 0.05) * 0.8, 17, 0, 0, 0],
    };
  },
};

export default world;
