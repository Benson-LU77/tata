/**
 * Residents — pure f(t). No simulation state: given a time, every creature
 * has a position, so a sleeping tab wakes up consistent and everything is
 * testable. People circle their home block on the streets, cats wander
 * shorter kerb loops, birds cross the sky. Counts grow sub-linearly with
 * the number of notes — a city with company, not a crowd.
 */

import type { CityPlan } from "./plan";
import { CELL } from "./plan";
import { STRIDE } from "./overture";
import { rng, hash32 } from "./layout";

export type CreatureKind = "person" | "cat" | "bird" | "dog" | "you";

export type CreatureExtras = { cats: number; birds: number; dogs: number };

export type Creature = {
  /** render index only — never persist anything against this */
  id: number;
  /** stable identity ("person:7", "cat:2") — populations only grow, so a
   *  key never changes hands; bonds and looks may safely attach to it */
  key: string;
  kind: CreatureKind;
  seed: number;
  /** anchor: which block (index into plan.blocks) it lives around */
  block: number;
  /** which way round the block, where that isn't left to the seed */
  clockwise?: boolean;
  /** stands here, looking at something, and does not walk the round */
  stand?: { x: number; z: number };
};

export type Pose = {
  x: number;
  y: number;
  z: number;
  /** heading in radians */
  facing: number;
  moving: boolean;
  /** walk-cycle phase 0..2π */
  phase: number;
};

/** ground covered by one walk cycle, as drawn. The phase is always distance
 *  walked over this: a rate of its own is a creature skating */
const STRIDES: Partial<Record<CreatureKind, number>> = { cat: 0.9, dog: 1.4 };
export const strideOf = (kind: CreatureKind) => STRIDES[kind] ?? STRIDE;
const gait = (kind: CreatureKind, walked: number) => (walked * Math.PI * 2) / strideOf(kind);

/** four beats to a walk: stride, feet passing, stride, feet passing. People
 *  and dogs idle on their feet, so that drawing doubles as the passing one;
 *  a cat idles sitting down, and used to sit twice in every step */
export function walkFrame(kind: CreatureKind, moving: boolean, phase: number): "i" | "a" | "b" | "p" {
  if (!moving) return "i";
  const beat = ((Math.floor(phase / (Math.PI / 2)) % 4) + 4) % 4;
  return beat === 0 ? "a" : beat === 2 ? "b" : kind === "cat" ? "p" : "i";
}

export const BLOCK_SPAN_X = 7 * CELL;
export const BLOCK_SPAN_Z = 6 * CELL;
const MARGIN = CELL * 0.5;

export function creaturesFor(
  plan: CityPlan,
  noteCount: number,
  extras: CreatureExtras = { cats: 0, birds: 0, dogs: 0 },
): Creature[] {
  if (plan.blocks.length === 0) return [];
  // your first evening: you stand by the plot, and watch what you built on it
  // go up. The scene then walks you out to the road, and your rounds begin
  const first = noteCount <= 1 ? (plan.lots[0] ?? plan.tonight) : undefined;
  const you: Creature = { id: 0, key: "you:0", kind: "you", seed: 0xa11ce, block: plan.blocks.length - 1 };
  if (first) you.stand = { x: first.x - 1.05, z: first.z + 2.15 };
  if (noteCount === 0) return first ? [you] : [];
  const people = Math.min(60, Math.max(2, Math.round(3 * Math.log(1 + noteCount))));
  const cats = Math.min(12, Math.floor(noteCount / 8)) + extras.cats;
  const birds = Math.min(8, Math.floor(noteCount / 15)) + extras.birds;
  const out: Creature[] = [];
  let id = 0;
  const add = (kind: CreatureKind, count: number) => {
    for (let i = 0; i < count; i += 1) {
      const key = `${kind}:${i}`;
      const seed = hash32(key);
      out.push({ id, key, kind, seed, block: seed % plan.blocks.length });
      id += 1;
    }
  };
  add("person", people);
  add("cat", cats);
  add("bird", birds);
  add("dog", extras.dogs);
  // a dog lives on some cat's street and goes round it the same way, or the
  // two would hardly ever meet: left to their seeds, one city in nine
  const strays = out.filter((c) => c.kind === "cat");
  out.filter((c) => c.kind === "dog").forEach((dog, i) => {
    const cat = strays[i % Math.max(1, strays.length)];
    if (!cat) return;
    dog.block = cat.block;
    dog.clockwise = roundOf(cat).clockwise;
  });
  // and you — one amber figure, living in the newest month
  out.push({ ...you, id });
  return out;
}

/** the round each one walks: how fast, and which way */
const PACES: Partial<Record<CreatureKind, [number, number]>> = { cat: [0.9, 0.5], dog: [2.4, 0.6], person: [1, 0.5] };
function roundOf(c: Creature): { pace: number; clockwise: boolean } {
  const rand = rng(c.seed);
  const [slowest, spread] = PACES[c.kind] ?? [1.1, 0];
  rand(); // the first is where on it they start: see poseAt
  const pace = slowest + rand() * spread;
  const clockwise = rand() < 0.5;
  return { pace, clockwise: c.clockwise ?? clockwise };
}
export const paceOf = (c: Creature) => roundOf(c).pace;

/** rectangular street loop around a block, with idle pauses at corners */
function loopPose(
  cx: number,
  cz: number,
  halfX: number,
  halfZ: number,
  speed: number,
  pauseFrac: number,
  t: number,
  clockwise: boolean,
): { x: number; z: number; facing: number; moving: boolean; dist: number } {
  const perim = 4 * (halfX + halfZ);
  const loopTime = perim / speed / (1 - pauseFrac);
  let p = (t % loopTime) / loopTime; // 0..1 including pauses
  // counter-clockwise walkers traverse the ring in reverse, so their
  // velocity is opposite the segment direction — flip facing to match
  const dir = clockwise ? 1 : -1;
  if (!clockwise) p = 1 - p;
  // four segments, each with a pause at its end
  const segTimes = [halfX * 2, halfZ * 2, halfX * 2, halfZ * 2].map(
    (l) => (l / perim) * (1 - pauseFrac),
  );
  const pause = pauseFrac / 4;
  let x = cx - halfX;
  let z = cz - halfZ;
  let facing = 0;
  let moving = true;
  let acc = 0;
  const corners = [
    { x: cx + halfX, z: cz - halfZ, dx: 1, dz: 0 },
    { x: cx + halfX, z: cz + halfZ, dx: 0, dz: 1 },
    { x: cx - halfX, z: cz + halfZ, dx: -1, dz: 0 },
    { x: cx - halfX, z: cz - halfZ, dx: 0, dz: -1 },
  ];
  let sx = cx - halfX;
  let sz = cz - halfZ;
  for (let s = 0; s < 4; s += 1) {
    const seg = segTimes[s];
    const corner = corners[s];
    if (p < acc + seg) {
      const f = (p - acc) / seg;
      x = sx + (corner.x - sx) * f;
      z = sz + (corner.z - sz) * f;
      facing = Math.atan2(corner.dx * dir, corner.dz * dir);
      moving = true;
      return { x, z, facing, moving, dist: 0 };
    }
    acc += seg;
    if (p < acc + pause) {
      x = corner.x;
      z = corner.z;
      facing = Math.atan2(corner.dx * dir, corner.dz * dir);
      moving = false;
      return { x, z, facing, moving, dist: 0 };
    }
    acc += pause;
    sx = corner.x;
    sz = corner.z;
  }
  return { x, z, facing, moving, dist: 0 };
}

export function poseAt(c: Creature, plan: CityPlan, tSec: number): Pose {
  const rand = rng(c.seed);
  const block = plan.blocks[c.block] ?? plan.blocks[0];
  const cx = block.x + BLOCK_SPAN_X / 2;
  const cz = block.z + BLOCK_SPAN_Z / 2;
  const t = tSec + rand() * 500; // phase offset per creature
  const { pace, clockwise } = roundOf(c);

  if (c.kind === "bird") {
    // straight glides across the whole city, wrapping
    const b = plan.bounds;
    const w = b.maxX - b.minX + 60;
    const speed = 3.5 + rand() * 2;
    const zLane = b.minZ + ((c.seed >>> 6) % 100) / 100 * (b.maxZ - b.minZ);
    const x = b.minX - 30 + ((t * speed) % w);
    const y = 8 + rand() * 6;
    return { x, y, z: zLane + Math.sin(t * 0.6 + rand() * 6) * 2, facing: Math.PI / 2, moving: true, phase: t * 9 };
  }

  if (c.kind === "cat") {
    const side = MARGIN * 0.6;
    const p = loopPose(
      cx,
      cz,
      BLOCK_SPAN_X / 2 + side,
      BLOCK_SPAN_Z / 2 + side,
      pace,
      0.45,
      t,
      clockwise,
    );
    return { ...p, y: 0, phase: gait(c.kind, t * pace) };
  }

  if (c.kind === "dog") {
    // the dog patrols: faster, wider loop, hardly ever stops
    const p = loopPose(
      cx,
      cz,
      BLOCK_SPAN_X / 2 + MARGIN * 1.4,
      BLOCK_SPAN_Z / 2 + MARGIN * 1.4,
      pace,
      0.08,
      t,
      clockwise,
    );
    return { ...p, y: 0, phase: gait(c.kind, t * pace) };
  }

  if (c.stand) {
    // half turned to the plot, half to us
    return { x: c.stand.x, y: 0, z: c.stand.z, facing: Math.PI * 0.6, moving: false, phase: 0 };
  }

  if (c.kind === "you") {
    // you walk the newest block, unhurried, pausing often
    const p = loopPose(
      cx,
      cz,
      BLOCK_SPAN_X / 2 + MARGIN,
      BLOCK_SPAN_Z / 2 + MARGIN,
      1.1,
      0.42,
      t,
      true,
    );
    return { ...p, y: 0, phase: gait(c.kind, t * 1.1) };
  }

  // a stroll, and the feet keep to it: the phase is the distance walked
  const p = loopPose(
    cx,
    cz,
    BLOCK_SPAN_X / 2 + MARGIN,
    BLOCK_SPAN_Z / 2 + MARGIN,
    pace,
    0.3,
    t,
    clockwise,
  );
  return { ...p, y: 0, phase: gait(c.kind, t * pace) };
}

/** where somebody standing in the month steps out onto its ring road: straight
 *  along the plots, never behind the building they were looking at */
export function roadFrom(plan: CityPlan, block: number, at: { x: number; z: number }): { x: number; z: number } {
  const b = plan.blocks[block] ?? plan.blocks[0];
  const x0 = b.x - MARGIN;
  const x1 = b.x + BLOCK_SPAN_X + MARGIN;
  const z0 = b.z - MARGIN;
  const z1 = b.z + BLOCK_SPAN_Z + MARGIN;
  const x = Math.min(x1, Math.max(x0, at.x));
  const z = Math.min(z1, Math.max(z0, at.z));
  const north = Math.abs(at.z - z0);
  const ways = [
    { x, z: z1, d: Math.abs(z1 - at.z) },
    { x: x0, z, d: Math.abs(at.x - x0) },
    { x: x1, z, d: Math.abs(x1 - at.x) },
    { x, z: z0, d: north < CELL / 2 ? north : Infinity },
  ];
  const best = ways.reduce((a, w) => (w.d < a.d ? w : a));
  return { x: best.x, z: best.z };
}

/** how far to move a walker's clock for their round to pass this spot now */
export function clockAt(c: Creature, plan: CityPlan, tSec: number, at: { x: number; z: number }): number {
  const miss = (s: number) => {
    const p = poseAt(c, plan, tSec + s);
    return Math.hypot(p.x - at.x, p.z - at.z) + (p.moving ? 0 : 0.5);
  };
  const search = (from: number, to: number, by: number) => {
    let best = from;
    for (let s = from; s <= to; s += by) if (miss(s) < miss(best)) best = s;
    return best;
  };
  const near = search(0, 180, 0.25); // your slowest lap is some 140 s
  return search(near - 0.25, near + 0.25, 0.005);
}
