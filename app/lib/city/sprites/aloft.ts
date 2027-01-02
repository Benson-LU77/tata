/**
 * Places with a view: a cabin on the big wheel, the basket of the balloon, the
 * balcony of the observatory, and a bench. Where you are in each, and when.
 */

import type { Perch } from "./landmarks";
import { type Seen, Sheet, type SpunPaint, trimmed } from "./turning";

const PX = 1 / 15;
/** a place in the picture: this far across, and up, in drawn pixels */
export const skyward = (yaw: number, across: number, up: number): Perch => ({
  x: across * PX * Math.cos(yaw), z: -across * PX * Math.sin(yaw), up,
});

/* ---------- the big wheel ---------- */

const WHEEL_FPS = 1.6;
const WHEEL = ["ferris_a", "ferris_b", "ferris_c", "ferris_d"];
/** eight cabins, four drawings to an eighth of a turn */
const STEPS = 32;
export const WHEEL_TURN = STEPS / WHEEL_FPS;
const wheelStep = (t: number) => Math.floor(t * WHEEL_FPS);
export const wheelSeen = (t: number): Seen => ({ name: WHEEL[wheelStep(t) % 4], mirror: 0, foot: 0 });
/** a cabin is at the bottom, with its door open */
export const wheelBoards = (t: number) => wheelStep(t) % 4 === 0;
/** where the cabin you got into at `since` has got to */
export function cabin(yaw: number, t: number, since: number): Perch {
  const a = Math.PI + ((wheelStep(t) - wheelStep(since)) / STEPS) * 2 * Math.PI;
  return skyward(yaw, Math.round(24.5 * Math.sin(a)), Math.round(34 + 24.5 * Math.cos(a)));
}

/* ---------- the balloon ---------- */

/** something that takes its time between two states: 0 and 1 */
export type Glide = { from: number; since: number; to: 0 | 1; dur: number };
export function glideAt(g: Glide, t: number): number {
  const p = Math.min(1, Math.max(0, (t - g.since) / g.dur));
  return g.from + (g.to - g.from) * p * p * (3 - 2 * p);
}
/** the same one if it is going there already: it never starts over */
export const glideTo = (g: Glide, to: 0 | 1, t: number): Glide => (g.to === to ? g : { ...g, from: glideAt(g, t), since: t, to });

/** seconds it takes to come down, or go up again */
export const BALLOON_DOWN = 9;
/** between its own drifting and the ground: over the spot before it is down,
 *  and off the ground before it wanders */
export function balloonBetween<T extends { x: number; y: number; z: number }>(free: T, down: { x: number; z: number }, k: number) {
  const over = 1 - (1 - k) ** 2;
  return { x: free.x + (down.x - free.x) * over, y: free.y * (1 - k * k), z: free.z + (down.z - free.z) * over };
}
export const basket = (yaw: number): Perch => skyward(yaw, 0, 7);

/* ---------- the observatory ---------- */

const DRUM = 17;
const WALK = 24;
const RAIL = 30;
const DOME = 13;
/** the observatory in numbers, and its paint: the drawing here and the thing
 *  itself (solid.ts) have them in common */
export const TOWER = { DRUM, WALK, RAIL, DOME, BASE: WALK + 5 };
const stone = (side: number) => (side < -0.6 ? "6" : side < 0.2 ? "9" : side < 0.7 ? "5" : "8");
export const wallPaint: SpunPaint = (_a, z, _r, side) => {
  if (z < 2) return side < 0.3 ? "8" : "4";
  if (z > WALK - 2) return "4";
  if (z > 16 && z < 17.6) return side < 0.2 ? "5" : "4"; // a course of darker stone
  return stone(side);
};
/** a door and two lit windows, `x` across from the middle and `z` up */
export const frontInk = (x: number, z: number): string | null => {
  const arch = z < 0 || z >= 14 ? -1 : z < 9 ? 4 : Math.sqrt(Math.max(0, 16 - (z - 9) ** 2));
  if (Math.abs(x) <= arch) return Math.abs(x) > arch - 1 || z > 12 ? "4" : x === 0 ? "1" : x === 2 && z === 5 ? "7" : "2";
  const w = Math.abs(x) - 10;
  if (Math.abs(w) > 2 || z < 7 || z > 14) return null;
  return Math.abs(w) === 2 || z === 7 || z === 14 ? "4" : w === 0 ? "9" : "7";
};
export const walkPaint: SpunPaint = (_a, z, r, side) => (z < WALK - 0.3 ? (side < 0.3 ? "8" : "4") : r > DRUM + 3 ? "9" : "5");
export const railPaint = (a: number, z: number, side: number): string => {
  if (z > RAIL - 1) return side < 0.3 ? "7" : "9";
  // panels between the posts: gaps would only show as black specks
  const post = Math.abs((((a / (2 * Math.PI)) * 20) % 1) - 0.5) < 0.09;
  return post ? (side < 0.3 ? "9" : "5") : side < 0.3 ? "8" : "4";
};
export const domeProfile: [number, number][] = [
  [DOME + 0.8, WALK], [DOME + 0.8, WALK + 5],
  ...Array.from({ length: 13 }, (_, i): [number, number] => {
    const e = (i / 12) * (Math.PI / 2);
    return [DOME * Math.cos(e), WALK + 5 + DOME * 0.78 * Math.sin(e)];
  }),
];
const domeTurn = (state: number) => ([-52, -52, -52, -52, -30, -76][state] * Math.PI) / 180;
export const domePaint = (state: number): SpunPaint => {
  const wide = [0.7, 2.4, 4.4, 4.4, 4.4, 4.4][state];
  const turn = domeTurn(state);
  const base = WALK + 5;
  return (a, z, r, side) => {
    if (z < base) return z > base - 1.2 ? "4" : stone(side);
    const x = Math.sin(a) * r;
    const near = Math.cos(a) * r;
    const open = x * Math.sin(turn) + near * Math.cos(turn) > -3 && Math.abs(x * Math.cos(turn) - near * Math.sin(turn)) < wide;
    if (open) return state === 0 ? "4" : "1";
    // light from the upper left, in four plain steps
    const lit = side * (r / DOME) * 0.9 - (z - base) / DOME;
    return lit < -0.72 ? "7" : lit < -0.05 ? "6" : lit < 0.42 ? "9" : "5";
  };
};
/** the telescope, once it looks out of the gap: how long, and which way.
 *  Across, towards us, up */
export const scopeOut = (state: number): { long: number; dir: [number, number, number]; turn: number } => {
  const turn = domeTurn(state);
  const e = ([0, 0, 50, 50, 62, 44][state] * Math.PI) / 180;
  return { long: [0, 0, 20, 34, 34, 34][state], dir: [Math.sin(turn) * Math.cos(e), Math.cos(turn) * Math.cos(e), Math.sin(e)], turn };
};

/** 0 shut, 1 and 2 opening, 3 to 5 open and looking about */
function observatory(state: number): { rows: string[]; foot: number } {
  const s = new Sheet(64, 110, 84);
  s.turn([[DRUM + 1.5, 0], [DRUM + 1.5, 2], [DRUM, 2], [DRUM, WALK]], wallPaint);
  // the front, always round our side
  for (let z = 0; z < 15; z += 1) {
    for (let x = -12; x <= 12; x += 1) s.put(x + 0.5, Math.sqrt(Math.max(0, DRUM * DRUM - x * x)) + 0.8, z + 0.2, frontInk(x, z) ?? ".");
  }
  // the balcony, its rail, and the dome standing in the middle of it
  s.turn([[0, WALK], [DRUM + 4, WALK], [DRUM + 4, WALK - 2.4]], walkPaint);
  s.turn([[DRUM + 3.5, WALK], [DRUM + 3.5, RAIL]], (a, z, _r, side) => (z <= RAIL - 1 && Math.cos(a) < 0 ? "4" : railPaint(a, z, side)));
  s.turn(domeProfile, domePaint(state));
  const { long, dir, turn } = scopeOut(state);
  const base = WALK + 5;
  for (let k = 6; k <= long; k += 0.3) {
    const fat = k > long - 4 ? 3.4 : k > long * 0.55 ? 2.6 : 3;
    for (let a = 0; a < 40; a += 1) {
      const q = (a / 40) * 2 * Math.PI;
      const u = Math.cos(q) * fat;
      const v = Math.sin(q) * fat;
      // a paler ring at the end and one half way, or it is only a stick
      const ring = k > long - 4 || Math.abs(k - long * 0.55) < 0.8;
      const ink = v > 0.9 ? (ring ? "7" : "9") : v > -1.2 ? (ring ? "6" : "8") : "4";
      s.put(dir[0] * k + Math.cos(turn) * u, dir[1] * k - Math.sin(turn) * u, base + 2 + dir[2] * k + v, ink);
    }
  }
  return trimmed(s.rows(), 84);
}
const domes = [0, 1, 2, 3, 4, 5].map(observatory);
export const DOME_FRAMES = domes.map((_, i) => `observatory_${i}`);
/** `open` from 0 to 1; once it is, it looks at one thing and then another */
export const domeState = (open: number, t: number): number =>
  open < 0.1 ? 0 : open < 0.5 ? 1 : open < 0.95 ? 2 : [3, 4, 3, 5][Math.floor(t / 4) % 4];
export function domeSeen(open: number, t: number): Seen {
  const n = domeState(open, t);
  return { name: DOME_FRAMES[n], mirror: 0, foot: domes[n].foot };
}
/** at the rail, clear of the telescope */
export const balcony = (yaw: number): Perch => skyward(yaw, 15, 23);
/** the same in the street: on the walk itself, round to one side */
export const onWalk = (yaw: number): Perch => {
  const [side, near] = [14.5 * PX, 12 * PX];
  return { x: side * Math.cos(yaw) + near * Math.sin(yaw), z: near * Math.cos(yaw) - side * Math.sin(yaw), up: WALK };
};
/** at its door, which is always round our side */
export const doorstep = (yaw: number): Perch => ({ x: Math.sin(yaw) * (DRUM + 1) * PX, z: Math.cos(yaw) * (DRUM + 1) * PX, up: 0 });
/** the stairs: out of sight for a moment on the way up, and on the way down */
export const STAIRS = 1.2;

/** one falls every few seconds while you are up there: how far along it is */
export function meteorAt(t: number): { step: number; across: number; up: number } | null {
  const EVERY = 3.4;
  const n = Math.floor(t / EVERY);
  const p = (t - n * EVERY) / 0.7;
  if (p >= 1) return null;
  const h = ((n * 7919) % 97) / 97;
  return { step: p < 0.2 ? 0 : p < 0.75 ? 1 : 2, across: -70 + h * 120 - p * 34, up: 92 + ((n * 31) % 40) - p * 17 };
}
export const METEORS = ["meteor_0", "meteor_1", "meteor_2"];
const streak = (long: number, inks: string): string[] =>
  Array.from({ length: Math.ceil(long / 2) + 1 }, (_, y) =>
    Array.from({ length: long + 2 }, (_x, x) => {
      const down = Math.round((long - x) / 2);
      return x <= long && down === y ? inks[Math.min(inks.length - 1, Math.floor((x / (long + 1)) * inks.length))] : ".";
    }).join(""));

/** what is drawn here and nowhere else */
export const ALOFT_PX: Record<string, string[]> = {
  ...Object.fromEntries(DOME_FRAMES.map((n, i) => [n, domes[i].rows])),
  meteor_0: streak(8, "776"),
  meteor_1: streak(20, "7776698"),
  meteor_2: streak(14, "9884"),
};

/** sat down at one end, with your feet on the ground: there is room for two */
export const BENCH_YOU = -5;
export const benchSeat = (yaw: number): Perch => skyward(yaw, BENCH_YOU, 0);
/** the bench itself, from its middle, in world units: where its back and the
 *  edge of its seat are, and how far it goes to either side. */
const BENCH = { back: -0.09, rear: -0.21, edge: 0.34, half: 0.88 };
/** the lens looks down a little, and its arms and its back stand up towards it */
const STANDS = 0.2;
/** half as wide as a hat */
const HALF = 0.48;
/** far enough round for the back of it to be what you see, and then it is your
 *  back as well: a face with a plank across it is what comes of any other way */
export const behindBench = (rel: number): boolean => Math.cos(rel) < -0.3;
/**
 * In the street you are a flat picture, and the bench is not: seen from a
 * corner its back would go through your head. So you are put as much nearer
 * the lens as it takes to be this side of all of it, or, from behind, that much
 * further off. It only settles what is in front of what.
 * `rel`: round from the front of it. `x`: where along it, in drawn pixels.
 * `legs`: they hang over the edge.
 */
export function clearOfBench(rel: number, x: number, legs: boolean): number {
  const [s, c] = [Math.sin(rel), Math.cos(rel)];
  // to the end of it that is nearer the lens
  const most = (BENCH.half - Math.sign(s) * x * PX) * Math.abs(s);
  // end on, whoever is nearer the lens comes before the other
  const first = 0.15 * Math.sign(x) * s;
  const slant = HALF * Math.abs(s / (Math.abs(c) < 1e-3 ? 1e-3 : c));
  const reach = (z: number) => Math.min(slant + z / Math.max(1e-3, Math.abs(c)), most + z * Math.abs(c));
  if (c >= 0) return Math.max(0, reach(legs ? BENCH.edge : BENCH.back)) + STANDS + first;
  if (!behindBench(rel)) return most + BENCH.rear * c + STANDS + first;
  return -Math.max(0, reach(BENCH.rear)) - 0.06;
}
