import type { WorldModule } from "../types";
import { TAU, gauss, lerp, mixc } from "../threeKit";

// A dark sphere in a blazing gold accretion disk. Particles orbit faster near the centre (Kepler-ish w ~ r^-1.5),
// and a thin light ring always faces the camera. Intro: the camera starts inside the disk and pulls back.
const world: WorldModule = {
  kind: "3d",
  create({ THREE, kit, root, camera, quality }) {
    const disk = new THREE.Group();
    disk.rotation.x = 0.16; disk.rotation.z = -0.12;
    root.add(disk);

    const N = Math.round(17000 * quality);
    const d = kit.points(N, 0.055);
    const R = new Float32Array(N), A = new Float32Array(N), Y = new Float32Array(N), Wv = new Float32Array(N);
    const c0 = [1, 0.97, 0.9], c1 = [1, 0.7, 0.32], c2 = [0.42, 0.2, 0.08];
    for (let i = 0; i < N; i++) {
      const r = 1.95 + Math.pow(Math.random(), 1.8) * 6.5;
      R[i] = r; A[i] = Math.random() * TAU; Y[i] = gauss() * 0.045 * r; Wv[i] = 1.7 / Math.pow(r, 1.5);
      const k = (r - 1.95) / 6.5;
      d.col.set(k < 0.3 ? mixc(c0, c1, k / 0.3) : mixc(c1, c2, (k - 0.3) / 0.7), i * 3);
    }
    disk.add(d.pts);

    root.add(new THREE.Mesh(new THREE.SphereGeometry(1.55, 48, 48), new THREE.MeshBasicMaterial({ color: 0x000000 })));

    const ring = new THREE.Group();
    root.add(ring);
    const l = kit.points(Math.round(4200 * quality), 0.05);
    for (let i = 0; i < l.n; i++) {
      const a = Math.random() * TAU, r = 1.62 + Math.abs(gauss()) * 0.28;
      l.pos.set([Math.cos(a) * r, Math.sin(a) * r * 1.02, 0], i * 3);
      const b = (0.55 + 0.45 * Math.max(0, Math.sin(a))) * (1 - (r - 1.62) * 1.6);
      l.col.set([b, b * 0.88, b * 0.66], i * 3);
    }
    ring.add(l.pts);
    root.add(kit.glow(0xffb347, 14, 0.35));

    return {
      update(_t, dt) {
        for (let i = 0; i < N; i++) {
          A[i] += Wv[i] * dt * 0.55;
          const r = R[i], a = A[i];
          d.pos[i * 3] = Math.cos(a) * r; d.pos[i * 3 + 1] = Y[i]; d.pos[i * 3 + 2] = Math.sin(a) * r;
        }
        d.g.attributes.position.needsUpdate = true;
        ring.quaternion.copy(camera.quaternion);
      },
      cameraAt: (p, t) => [Math.sin(t * 0.04) * 2.5 * p, lerp(0.35, 2.2, p), lerp(3.4, 14, p), 0, 0, 0],
    };
  },
};

export default world;
