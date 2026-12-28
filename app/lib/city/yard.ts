/**
 * Your cat's own ground: a small round of land the coast puts out for it at
 * the side of the month you live in, with its bed in the middle. What stands
 * round the bed comes with knowing you: a bowl, then a mat, then a fence with
 * its face on the gatepost. The land is there from the first evening.
 *
 * All of it goes where the bed goes. Set down on a day of the month, which is
 * a small place, the same things stand closer together.
 */
import type { Ground } from "./moving";
import { CELL } from "./plan";
import { BLOCK_SPAN_X } from "./residents";
import { TEXEL } from "./sprites/data";

export type Cape = Ground & { rx: number; rz: number; /** which way the sea is */ side: 1 | -1; /** where the shore begins */ root: number };

/** the land: past a south corner, where you stop for a while on every round.
 *  Not on the south shore, where the tram would stand in front of it; and on
 *  the side with no other month against it, which the newest one always has */
export function capeOf(blocks: Ground[]): Cape | null {
  const here = blocks[blocks.length - 1];
  if (!here) return null;
  const walled = blocks.some((b) => b.z === here.z && b.x > here.x && b.x < here.x + BLOCK_SPAN_X * 2);
  const side = walled ? -1 : 1;
  const edge = walled ? here.x : here.x + BLOCK_SPAN_X;
  return { x: edge + 6.15 * side, z: here.z + 17.5, rx: 2.7, rz: 2.8, side, root: edge + 2.55 * side };
}

/** the next one along the same shore, north of it and a little larger: that
 *  one is yours (home.ts) */
export function plotOf(blocks: Ground[]): Cape | null {
  const c = capeOf(blocks);
  return c && { ...c, z: c.z - 6.9, rx: 3.2, rz: 3.1 };
}

/** a rounded square, a little out of true, and the neck that joins it on. The
 *  ground shader works out the same line pixel by pixel: change both */
export function onCape(c: Cape, x: number, z: number): boolean {
  const out = (x - c.x) * c.side;
  const dz = z - c.z;
  if (out < 0 && (x - c.root) * c.side >= 0 && Math.abs(dz) < 2) return true;
  const w = 1 + 0.03 * Math.sin(dz * 1.9 + 1) + 0.03 * Math.sin(out * 2.3);
  return Math.abs(out / (c.rx * w)) ** 3.2 + Math.abs(dz / (c.rz * w)) ** 3.2 < 1;
}

/** the bed, when nobody has moved it */
export function nestHome(blocks: Ground[]): Ground {
  const c = capeOf(blocks)!;
  return { x: c.x + 0.15 * c.side, z: c.z - 0.65 };
}
export const isHome = (nest: Ground, blocks: Ground[]): boolean => {
  const c = capeOf(blocks);
  if (!c) return false;
  const h = nestHome(blocks);
  return Math.hypot(h.x - nest.x, h.z - nest.z) < 0.01;
};

/** the yard as a place to put the bed back on: it takes up four days' room */
export function homeGround(blocks: Ground[]): (Ground & { days: Ground[] })[] {
  const c = capeOf(blocks);
  if (!c) return [];
  const mid = { x: Math.round(c.x / CELL) * CELL, z: Math.round(c.z / CELL) * CELL };
  const days = [-0.5, 0.5].flatMap((i) => [-0.5, 0.5].map((j) => ({ x: mid.x + i * CELL, z: mid.z + j * CELL })));
  return [{ ...nestHome(blocks), days }];
}

export type Rail = Ground & { /** the way the fence runs on from here; none: its last post */ on: "x" | "z" | null };
export type Yard = {
  bowl: Ground;
  mat: Ground & { hw: number; hd: number };
  sign: Ground;
  post: Ground;
  yarn: Ground;
  rails: Rail[];
  /** the way in, when there is a fence to go round */
  gate: { x: number; z0: number; z1: number } | null;
};

/** six drawn pixels from post to post, seen from a corner */
export const RAIL_STEP = (6 * TEXEL) / Math.SQRT1_2;
const STEP = RAIL_STEP;
/** posts from `at` towards +x or +z, as many as fit in `len` */
const run = (at: Ground, along: "x" | "z", len: number): Rail[] => {
  const n = Math.floor(len / STEP + 1e-6);
  return Array.from({ length: n + 1 }, (_, i) => ({
    x: at.x + (along === "x" ? i * STEP : 0), z: at.z + (along === "z" ? i * STEP : 0), on: i < n ? along : null,
  }));
};

export function yardAt(nest: Ground, blocks: Ground[]): Yard {
  const by = (x: number, z: number): Ground => ({ x: nest.x + x, z: nest.z + z });
  if (!isHome(nest, blocks)) {
    return {
      bowl: by(0.95, 0.75),
      mat: { ...by(-0.55, 0.95), hw: 0.6, hd: 0.6 },
      sign: by(1.4, -0.1),
      post: by(0.1, -1.1),
      yarn: by(0.2, 1.35),
      rails: [...run(by(-1.4, -1.4), "x", 2.8), ...run(by(-1.4, -1.4 + STEP), "z", 1.2)],
      gate: null,
    };
  }
  // the fence is on the land side, whichever that is, and across the north
  const { side } = capeOf(blocks)!;
  const land = -2.35 * side;
  const north = run(by(side > 0 ? land : land - 6 * STEP, -1.7), "x", 6 * STEP);
  return {
    bowl: by(0.95, 0.75),
    mat: { ...by(-0.35, 2.1), hw: 0.8, hd: 0.8 },
    sign: by(side > 0 ? -2.28 : 2.35, side > 0 ? 1.1 : 1),
    post: by(0.1, -1.3),
    yarn: by(0.25, 1.8),
    rails: [...north, ...run(by(land, -1.7 + STEP), "z", 2 * STEP - 0.001), ...run(by(land, 1.7), "z", 2 * STEP)],
    gate: { x: nest.x + land, z0: nest.z - 0.3, z1: nest.z + 1.45 },
  };
}

/** level with the fence. Your own ground is north of all this */
export const levelWith = (gate: Yard["gate"], p: Ground): boolean => gate !== null && p.z > gate.z0 - 2;

/** the first leg of the way from here to there: by the gate, when the fence
 *  line is between them and the straight way would go through it */
export function byGate(from: Ground, to: Ground, gate: Yard["gate"]): Ground {
  if (!gate || (from.x - gate.x) * (to.x - gate.x) >= 0) return to;
  if (!levelWith(gate, from) && !levelWith(gate, to)) return to;
  const z = from.z + ((to.z - from.z) * (gate.x - from.x)) / (to.x - from.x);
  const [lo, hi] = [gate.z0 + 0.3, gate.z1 - 0.3]; // clear of the posts
  if (z >= lo && z <= hi) return to;
  // a step past the line, so as not to be stopped on it
  return { x: gate.x + Math.sign(to.x - gate.x) * 0.05, z: z < lo ? lo : hi };
}
