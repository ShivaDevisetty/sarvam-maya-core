import type * as THREE_NS from "three";
import type { ThreeKit } from "./threeKit";
import type { Surface } from "./paint2d";

export type WorldGroup = "Space" | "Spiritual" | "Nature" | "Energy";

// [camera x, y, z, look-at x, y, z]
export type CameraPose = [number, number, number, number, number, number];

// Everything a 3D world gets. `root` is its own group in the shared scene; the engine disposes it on switch.
export type Ctx3D = {
  THREE: typeof THREE_NS;
  kit: ThreeKit;
  root: THREE_NS.Group;
  camera: THREE_NS.PerspectiveCamera;
  overlay: HTMLElement; // for DOM labels (e.g. planet names); emptied on dispose
  size: () => { w: number; h: number };
  quality: number; // particle-count multiplier: Low 0.4, Medium 0.7, High 1
};

export type Ctx2D = { s: Surface; quality: number };

export type World3D = {
  update(t: number, dt: number): void;
  // p is intro progress, eased 0..1 over the first ~4 s; t is seconds since the world started
  cameraAt(p: number, t: number): CameraPose;
  dispose?(): void; // extra cleanup; geometry/material disposal of `root` is done by the engine
};

export type World2D = {
  draw(t: number, dt: number): void;
  dispose?(): void;
};

export type WorldModule =
  | { kind: "3d"; create(ctx: Ctx3D): World3D }
  | { kind: "2d"; create(ctx: Ctx2D): World2D };

export type WorldMeta = {
  id: string;
  title: string;
  group: WorldGroup;
  description: string;
  kind: "3d" | "2d";
  load: () => Promise<{ default: WorldModule }>;
};
