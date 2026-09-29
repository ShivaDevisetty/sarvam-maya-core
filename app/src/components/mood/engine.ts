import type * as THREE_NS from "three";
import type { Surface } from "./paint2d";
import { createThreeKit, ease, type ThreeKit } from "./threeKit";
import type { World2D, World3D, WorldMeta } from "./types";

export type EngineElements = { container: HTMLElement; gl: HTMLCanvasElement; c2: HTMLCanvasElement; overlay: HTMLElement; fade: HTMLElement };
export type EngineOptions = {
  quality: number; // particle-count multiplier
  reduced: boolean;
  autoQuality?: boolean; // step quality down while the frame rate stays low
  onQualityDrop?: (quality: number) => void;
  onError?: (message: string) => void;
};

const INTRO_SECONDS = 4.2; // camera intro length for 3D worlds
const FADE_SECONDS = 1.4; // every world fades in from black
const MAX_DPR = 1.5;
const FPS_WINDOW_SECONDS = 5; // auto quality: judge the average over this long
const MIN_FPS = 40;
const QUALITY_STEPS = [1, 0.7, 0.4]; // high, medium, low

type Current =
  | { meta: WorldMeta; kind: "3d"; world: World3D; root: THREE_NS.Group }
  | { meta: WorldMeta; kind: "2d"; world: World2D };

// Owns everything that renders: one shared WebGL renderer + camera (created on the first 3D world, so a
// 2D-only session never downloads Three.js), one 2D canvas, and a single requestAnimationFrame loop.
// Only the active world exists; switching disposes the old one completely.
export class MoodEngine {
  private THREE: typeof THREE_NS | null = null;
  private renderer: THREE_NS.WebGLRenderer | null = null;
  private scene: THREE_NS.Scene | null = null;
  private camera: THREE_NS.PerspectiveCamera | null = null;
  private kit: ThreeKit | null = null;
  private stars: THREE_NS.Points | null = null;
  private surface: Surface;
  private cur: Current | null = null;
  private token = 0; // guards against a slow import finishing after a newer switch
  private st = 0;
  private last = 0;
  private raf = 0;
  private loading = false;
  private fpsFrames = 0;
  private fpsTime = 0; // between picking a world and it being ready: hold the screen at black
  private destroyed = false;
  private mouse = { x: 0, y: 0 };
  private size = { w: 1, h: 1 };
  private resizeObserver: ResizeObserver;
  private tmpPos: THREE_NS.Vector3 | null = null;
  private tmpLook: THREE_NS.Vector3 | null = null;

  constructor(private els: EngineElements, private opts: EngineOptions) {
    this.surface = { g: els.c2.getContext("2d")!, W: 1, H: 1 };
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(els.container);
    els.container.addEventListener("pointermove", this.onPointer);
    document.addEventListener("visibilitychange", this.onVisibility);
    this.resize();
  }

  async show(meta: WorldMeta) {
    const my = ++this.token;
    // Cover the old world at once, so the title and the picture never disagree while the new one loads.
    this.loading = true;
    this.els.fade.style.opacity = "1";
    let mod;
    try {
      mod = (await meta.load()).default;
    } catch {
      // e.g. offline before this world was ever downloaded. Keep the screen dark and say why.
      if (my === this.token) this.opts.onError?.("Couldn't load this world. Check your connection, then pick it again.");
      return;
    }
    if (my !== this.token || this.destroyed) return;
    if (mod.kind === "3d" && !(await this.ensureThree())) return;
    if (my !== this.token || this.destroyed) return;

    this.teardownCurrent();
    const quality = this.opts.quality;
    if (mod.kind === "3d") {
      const T = this.THREE!;
      const root = new T.Group();
      this.scene!.add(root);
      const world = mod.create({ THREE: T, kit: this.kit!, root, camera: this.camera!, overlay: this.els.overlay, size: () => ({ ...this.size }), quality });
      this.cur = { meta, kind: "3d", world, root };
      this.els.gl.style.display = "block"; this.els.c2.style.display = "none";
    } else {
      const world = mod.create({ s: this.surface, quality });
      this.cur = { meta, kind: "2d", world };
      this.els.gl.style.display = "none"; this.els.c2.style.display = "block";
    }
    // Reduced motion skips the intro and fade.
    this.st = this.opts.reduced ? INTRO_SECONDS + 2 : 0;
    this.last = performance.now();
    this.loading = false;
    this.opts.onError?.(""); // clear any earlier load error
    this.resetFps();
    this.start();
  }

  replay() { if (this.cur) void this.show(this.cur.meta); }

  setOptions(next: Partial<EngineOptions>) {
    const qualityChanged = next.quality !== undefined && next.quality !== this.opts.quality;
    this.opts = { ...this.opts, ...next };
    if (qualityChanged) this.replay(); // particle counts are fixed at create time
  }

  destroy() {
    this.destroyed = true;
    this.stop();
    this.teardownCurrent();
    this.resizeObserver.disconnect();
    this.els.container.removeEventListener("pointermove", this.onPointer);
    document.removeEventListener("visibilitychange", this.onVisibility);
    if (this.stars) { this.stars.geometry.dispose(); (this.stars.material as THREE_NS.Material).dispose(); }
    this.kit?.dot.dispose();
    if (this.renderer) { this.renderer.dispose(); this.renderer.forceContextLoss(); }
    this.renderer = null; this.scene = null; this.camera = null; this.kit = null; this.stars = null;
  }

  private async ensureThree() {
    if (this.renderer) return true;
    try {
      const T = await import("three");
      if (this.destroyed) return false;
      // Match the prototype (r128): no colour management, linear output.
      T.ColorManagement.enabled = false;
      const renderer = new T.WebGLRenderer({ canvas: this.els.gl, antialias: true, powerPreference: "high-performance" });
      renderer.outputColorSpace = T.LinearSRGBColorSpace;
      renderer.setClearColor(0x020308);
      this.THREE = T; this.renderer = renderer;
      this.scene = new T.Scene();
      this.camera = new T.PerspectiveCamera(55, 1, 0.1, 600);
      this.kit = createThreeKit(T);
      this.stars = this.kit.starfield();
      this.scene.add(this.stars);
      this.tmpPos = new T.Vector3(); this.tmpLook = new T.Vector3();
      this.resize();
      return true;
    } catch {
      this.opts.onError?.("This world needs WebGL, which isn't available in this browser.");
      return false;
    }
  }

  private teardownCurrent() {
    const cur = this.cur;
    this.cur = null;
    if (!cur) return;
    cur.world.dispose?.();
    if (cur.kind === "3d") {
      this.scene?.remove(cur.root);
      const T = this.THREE!;
      cur.root.traverse((obj) => {
        const o = obj as THREE_NS.Mesh;
        if (o.geometry && !(obj instanceof T.Sprite)) o.geometry.dispose(); // sprites share three's internal quad
        const m = o.material;
        if (m) (Array.isArray(m) ? m : [m]).forEach((mat) => mat.dispose()); // the shared dot texture stays; the kit owns it
      });
    }
    this.els.overlay.replaceChildren();
  }

  private resize() {
    const { container, c2 } = this.els;
    const w = Math.max(1, container.clientWidth), h = Math.max(1, container.clientHeight);
    this.size = { w, h };
    const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
    c2.width = Math.round(w * dpr); c2.height = Math.round(h * dpr);
    this.surface.W = w; this.surface.H = h;
    if (this.renderer && this.camera) {
      this.renderer.setPixelRatio(dpr);
      this.renderer.setSize(w, h, false);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
    }
  }

  private start() {
    if (this.raf || this.destroyed || document.hidden || !this.cur) return;
    this.raf = requestAnimationFrame(this.frame);
  }

  private resetFps() { this.fpsFrames = 0; this.fpsTime = 0; }

  // Called once per frame with the real (unscaled) frame time.
  private trackFps(seconds: number) {
    if (!this.opts.autoQuality || this.loading) return;
    this.fpsFrames++; this.fpsTime += seconds;
    if (this.fpsTime < FPS_WINDOW_SECONDS) return;
    const fps = this.fpsFrames / this.fpsTime;
    this.resetFps();
    const next = QUALITY_STEPS.find((q) => q < this.opts.quality - 1e-6);
    if (fps < MIN_FPS && next !== undefined) {
      this.setOptions({ quality: next });
      this.opts.onQualityDrop?.(next);
    }
  }

  private stop() { if (this.raf) cancelAnimationFrame(this.raf); this.raf = 0; }

  private onVisibility = () => {
    if (document.hidden) this.stop();
    else { this.last = performance.now(); this.resetFps(); this.start(); }
  };

  private onPointer = (e: PointerEvent) => {
    const r = this.els.container.getBoundingClientRect();
    this.mouse = { x: (e.clientX - r.left) / r.width - 0.5, y: (e.clientY - r.top) / r.height - 0.5 };
  };

  private frame = (now: number) => {
    this.raf = 0;
    const cur = this.cur;
    if (!cur) return;
    const real = (now - this.last) / 1000;
    this.trackFps(real);
    const dt = Math.min(0.05, real) * (this.opts.reduced ? 0.3 : 1);
    this.last = now;
    this.st += dt;

    if (cur.kind === "3d") {
      const camera = this.camera!, pos = this.tmpPos!, look = this.tmpLook!;
      cur.world.update(this.st, dt);
      const c = cur.world.cameraAt(ease(this.st / INTRO_SECONDS), this.st);
      pos.set(c[0], c[1], c[2]); look.set(c[3], c[4], c[5]);
      // Portrait screens: pull the camera back so the scene still fits.
      const k = camera.aspect < 1 ? Math.min(2.1, (1 / camera.aspect) * 0.85) : 1;
      pos.sub(look).multiplyScalar(k).add(look);
      pos.x += this.mouse.x * 1.2; pos.y -= this.mouse.y * 0.8;
      camera.position.lerp(pos, this.st < 0.05 ? 1 : 0.12);
      camera.lookAt(look);
      this.renderer!.render(this.scene!, camera);
    } else {
      const s = this.surface, dpr = this.els.c2.width / s.W;
      s.g.setTransform(dpr, 0, 0, dpr, 0, 0);
      s.g.globalAlpha = 1; s.g.globalCompositeOperation = "source-over";
      cur.world.draw(this.st, dt);
    }
    this.els.fade.style.opacity = this.loading ? "1" : String(Math.max(0, 1 - this.st / FADE_SECONDS));
    this.start();
  };
}
