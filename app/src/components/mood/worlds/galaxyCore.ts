import type { WorldModule } from "../types";
import { TAU, easeIO, gauss, lerp, mixc } from "../threeKit";

// A 3-arm spiral (gold core, pink/violet/teal edges) with a light jet from the centre.
// Intro: the camera swoops from overhead down to the galactic plane.
const world: WorldModule = {
  kind: "3d",
  create({ THREE, kit, root, quality }) {
    root.rotation.x = 0.42; root.rotation.z = 0.18;
    const disk = new THREE.Group();
    root.add(disk);

    const N = Math.round(20000 * quality);
    const d = kit.points(N, 0.06);
    const pal = [[1, 0.7, 0.4], [0.95, 0.5, 0.62], [0.62, 0.5, 1], [0.42, 0.85, 0.95]];
    for (let i = 0; i < N; i++) {
      const r = Math.pow(Math.random(), 1.5) * 9.5 + 0.08, arm = i % 3;
      const a = (arm * TAU) / 3 + r * 0.75 + gauss() * 0.33 * (0.4 + r * 0.08);
      const y = gauss() * 0.35 * Math.exp(-r * 0.3) + gauss() * 0.04;
      d.pos.set([Math.cos(a) * r, y, Math.sin(a) * r], i * 3);
      let c: number[];
      if (r < 1.3) { const b = 1.25 - r * 0.3; c = [b, b * 0.93, b * 0.78]; }
      else { const k = Math.min(1, (r - 1.3) / 7); c = mixc(pal[0], pal[1 + Math.floor(Math.random() * 3)], k); const b = 0.9 - k * 0.35; c = c.map((v) => v * b); }
      d.col.set(c, i * 3);
    }
    disk.add(d.pts);

    // dark dust lanes
    const dust = kit.points(Math.round(2600 * quality), 0.7);
    for (let i = 0; i < dust.n; i++) {
      const r = 1.5 + Math.random() * 8, a = Math.random() * TAU;
      dust.pos.set([Math.cos(a) * r, -0.3 + gauss() * 0.3, Math.sin(a) * r], i * 3);
      dust.col.set([0.1, 0.05, 0.03], i * 3);
    }
    disk.add(dust.pts);

    const j = kit.points(Math.round(2800 * quality), 0.08);
    const ph = Float32Array.from({ length: j.n }, () => Math.random());
    const sp = Float32Array.from({ length: j.n }, () => 0.6 + Math.random() * 0.6);
    root.add(j.pts);
    root.add(kit.glow(0xffd9a0, 8, 0.8));
    root.add(kit.glow(0xff9a50, 20, 0.25));

    return {
      update(t) {
        disk.rotation.y = t * 0.045;
        for (let i = 0; i < j.n; i++) {
          const h = (t * 0.16 * sp[i] + ph[i]) % 1, dir = i % 5 ? 1 : -0.6, H = h * 11 * dir;
          const rad = 0.04 + h * 0.55 + Math.abs(Math.sin(i)) * 0.1, a = ph[i] * 60 + t * 2.5;
          j.pos[i * 3] = Math.cos(a) * rad; j.pos[i * 3 + 1] = H; j.pos[i * 3 + 2] = Math.sin(a) * rad;
          const b = Math.pow(1 - h, 1.6) * (dir < 0 ? 0.6 : 1);
          j.col[i * 3] = b; j.col[i * 3 + 1] = b * 0.85; j.col[i * 3 + 2] = b * 0.6;
        }
        j.g.attributes.position.needsUpdate = true; j.g.attributes.color.needsUpdate = true;
      },
      cameraAt: (p, t) => [Math.sin(t * 0.03) * 2 * p, lerp(22, 3.8, easeIO(p)), lerp(2.5, 15, p), 0, 0.5, 0],
    };
  },
};

export default world;
