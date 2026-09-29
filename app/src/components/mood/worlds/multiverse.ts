import type * as THREE_NS from "three";
import type { WorldModule } from "../types";
import { easeIO, fib, gauss, lerp } from "../threeKit";

// About 28 bubble universes (a particle shell with a small spiral galaxy inside) linked by threads of light,
// with particles travelling along the threads. Intro: fly across the web to "your" bubble at the centre.
const world: WorldModule = {
  kind: "3d",
  create({ THREE, kit, root, quality }) {
    const U = 28, PP = Math.round(380 * Math.max(0.5, quality));
    type Cell = { p: THREE_NS.Vector3; r: number; hue: number[]; spin: number };
    const cs: Cell[] = [{ p: new THREE.Vector3(0, 0, 0), r: 3.2, hue: [1, 0.8, 0.45], spin: 0 }];
    while (cs.length < U) {
      const v = new THREE.Vector3((Math.random() - 0.5) * 70, (Math.random() - 0.5) * 30, (Math.random() - 0.5) * 70 - 10);
      if (v.length() < 9) continue;
      cs.push({ p: v, r: 1 + Math.random() * 1.6, hue: [], spin: 0 });
    }
    const pal = [[1, 0.78, 0.42], [0.45, 0.85, 1], [0.8, 0.6, 1], [1, 0.55, 0.72], [0.5, 1, 0.8]];
    cs.forEach((c, i) => { c.hue = i === 0 ? [1, 0.8, 0.45] : pal[i % 5]; c.spin = 0.1 + Math.random() * 0.25; });

    // Shell points (inner = 0) then a small two-arm galaxy (inner = 1), in local unit space.
    const shellCount = Math.round(PP * 0.47);
    const loc: [number, number, number, number][] = [];
    for (let k = 0; k < PP; k++) {
      if (k < shellCount) { const [x, y, z] = fib(k, shellCount); loc.push([x, y, z, 0]); }
      else { const r = Math.random() * 0.7, a = (k % 2) * Math.PI + r * 5 + gauss() * 0.3; loc.push([Math.cos(a) * r, gauss() * 0.04, Math.sin(a) * r, 1]); }
    }
    const u = kit.points(U * PP, 0.07);
    root.add(u.pts);

    // Each bubble links to its two nearest neighbours.
    const segs: number[] = [], links: [number, number][] = [];
    cs.forEach((c, i) => {
      const near = cs.map((d, j) => [j, c.p.distanceTo(d.p)] as [number, number]).filter((x) => x[0] !== i).sort((a, b) => a[1] - b[1]).slice(0, 2);
      near.forEach(([j]) => {
        if (i < j || !links.some((l) => l[0] === j && l[1] === i)) { links.push([i, j]); segs.push(c.p.x, c.p.y, c.p.z, cs[j].p.x, cs[j].p.y, cs[j].p.z); }
      });
    });
    const lg = new THREE.BufferGeometry();
    lg.setAttribute("position", new THREE.Float32BufferAttribute(segs, 3));
    root.add(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0xffd9a0, transparent: true, opacity: 0.14, blending: THREE.AdditiveBlending, depthWrite: false })));

    const FN = Math.round(1600 * quality);
    const f = kit.points(FN, 0.09), fp = Float32Array.from({ length: FN }, () => Math.random());
    for (let i = 0; i < FN; i++) f.col.set([1, 0.85, 0.6], i * 3);
    root.add(f.pts);
    root.add(kit.glow(0xffc46b, 12, 0.35));

    return {
      update(t) {
        let m = 0;
        cs.forEach((c, ci) => {
          const a = t * c.spin, ca = Math.cos(a), sa = Math.sin(a), pulse = 1 + 0.03 * Math.sin(t * 1.5 + ci);
          for (const [x, y, z, inner] of loc) {
            const R = c.r * (inner ? 1 : pulse), rx = x * ca - z * sa, rz = x * sa + z * ca;
            u.pos[m * 3] = c.p.x + rx * R; u.pos[m * 3 + 1] = c.p.y + y * R; u.pos[m * 3 + 2] = c.p.z + rz * R;
            const b = inner ? 1 - Math.hypot(x, z) : 0.35;
            u.col[m * 3] = c.hue[0] * b; u.col[m * 3 + 1] = c.hue[1] * b; u.col[m * 3 + 2] = c.hue[2] * b; m++;
          }
        });
        u.g.attributes.position.needsUpdate = true; u.g.attributes.color.needsUpdate = true;
        for (let i = 0; i < FN; i++) {
          const [a, b] = links[i % links.length], k = (fp[i] + t * 0.08) % 1, A = cs[a].p, B = cs[b].p;
          f.pos[i * 3] = lerp(A.x, B.x, k); f.pos[i * 3 + 1] = lerp(A.y, B.y, k); f.pos[i * 3 + 2] = lerp(A.z, B.z, k);
        }
        f.g.attributes.position.needsUpdate = true;
      },
      cameraAt: (p, t) => { const q = easeIO(p); return [lerp(14, Math.sin(t * 0.05) * 2, q), lerp(14, 1.4, q), lerp(80, 10, q), 0, 0, 0]; },
    };
  },
};

export default world;
