/**
 * How your cat gets about. It walks where you walked, a little way back, so
 * it goes round whatever you went round; when you stop it finds a clear place
 * to sit; and if its box is near, it goes and sees to that.
 *
 * Unlike the street it lives on, this one is not f(t): it follows. The state
 * is a step at a time, plain data in and plain data out, and losing it costs
 * nothing: the cat is simply at your side again.
 */

import { strideOf } from "./residents";
import { byGate, levelWith, type Yard } from "./yard";

export type Spot = { x: number; z: number };
/** just met; used to you; close; family */
export type Closeness = 0 | 1 | 2 | 3;
export type PetPlay = "nest" | "yarn" | "post" | "mat";

export type Pet = {
  /** where you have been, with how far you had walked by then */
  trail: (Spot & { d: number })[];
  /** how far along that walk the cat is */
  c: number;
  /** and how far to the side of it */
  off: Spot;
  at: Spot;
  facing: number;
  moving: boolean;
  walked: number;
  /** seconds since it, and since you, last took a step */
  still: number;
  waited: number;
  side: 1 | -1;
  seat: Spot | null;
  /** as things were when it sat down: the camera, and what was wrong there */
  seatYaw: number;
  seatCost: number;
  /** where you were standing then */
  seatFrom: Spot;
  /** what it is up to at its corner, and since when: null on the way there */
  play: { what: PetPlay; since: number | null } | null;
  /** how many of those it has been through */
  turn: number;
};

export type PetWorld = {
  you: Spot & { facing: number; moving: boolean };
  /** the camera, as it last rested */
  yaw: number;
  t: number;
  dt: number;
  close: Closeness;
  /** out on your round: there is room to walk at your side */
  abreast: boolean;
  /** being petted: it stays where it is */
  held: boolean;
  /** how you stand when there is something to look at together */
  look: number | null;
  /** the first evening the picture is a close one, with you at its edge: it
   *  sits before you, where it can be seen */
  front: boolean;
  /** what is near enough to go to, and where it sits down there */
  toys: ({ what: PetPlay } & Spot)[];
  /** the way into its yard, when there is a fence */
  gate: Yard["gate"];
  /** what is wrong with a spot, in steps it would rather walk */
  cost: (p: Spot) => number;
};

/** how far back it walks, and how far to the side */
const BACK = [2.1, 1.05, 1.05, 0.95];
const LANE = [0, 0.8, 0.75, 0.7];
/** how far off it sits: the last two lean on you */
const GAP = [2.1, 1.3, 1, 0.95];
/** you did not walk this in a frame: you are somewhere else now */
const LEAP = 2.5;
const SETTLE = 0.6; // you may only be turning a corner
const NOTICE = 1.4; // and then it remembers its box
export const PLAY_SECONDS = 5;
export const NAP_SECONDS = 12;
const REACH = 6.2;

const dist = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z);
/** so far across the screen and so far down it, on the ground */
const seen = (yaw: number, right: number, down: number): Spot => ({
  x: right * Math.cos(yaw) + down * Math.sin(yaw),
  z: -right * Math.sin(yaw) + down * Math.cos(yaw),
});
const acrossBy = (p: Spot, yaw: number) => p.x * Math.cos(yaw) - p.z * Math.sin(yaw);

/** beside you as the eye sees it, on the clearer side and the nearer one */
export function seatBy(you: Spot, cat: Spot, yaw: number, gap: number, cost: PetWorld["cost"]): Spot {
  let best: Spot | null = null;
  let bestC = Infinity;
  for (const side of [1, -1]) {
    for (const down of [0.12, 0.7, -0.6]) {
      const by = seen(yaw, side * gap, down);
      const p = { x: you.x + by.x, z: you.z + by.z };
      const c = dist(p, cat) + (down === 0.12 ? 0 : 0.8) + cost(p);
      if (c < bestC) {
        bestC = c;
        best = p;
      }
    }
  }
  return best!;
}

const seatIn = (w: PetWorld, cat: Spot): Spot => {
  const by = seen(w.yaw, 0.95, 1.5);
  const p = { x: w.you.x + by.x, z: w.you.z + by.z };
  return w.front && w.cost(p) < 6 ? p : seatBy(w.you, cat, w.yaw, GAP[w.close], w.cost);
};

/** where the walk had got to, `d` along it */
function trailAt(trail: Pet["trail"], d: number): Spot {
  let i = trail.length - 1;
  while (i > 0 && trail[i - 1].d >= d) i -= 1;
  const b = trail[i];
  const a = trail[i - 1];
  if (!a || b.d - a.d < 1e-9 || d >= b.d) return { x: b.x, z: b.z };
  const f = Math.max(0, (d - a.d) / (b.d - a.d));
  return { x: a.x + (b.x - a.x) * f, z: a.z + (b.z - a.z) * f };
}

/** there it is, at your side, as if it had been all along */
export function petBeside(w: PetWorld): Pet {
  const back = BACK[w.close];
  const { x, z, facing } = w.you;
  const trail = [
    { x: x - Math.sin(facing) * back, z: z - Math.cos(facing) * back, d: 0 },
    { x, z, d: back },
  ];
  const start = trail[0];
  const seat = w.you.moving ? null : seatIn(w, start);
  const at = seat ?? { x: start.x, z: start.z };
  return {
    trail, c: 0, off: { x: at.x - start.x, z: at.z - start.z }, at,
    facing: w.look ?? (w.you.moving ? facing : w.yaw), moving: w.you.moving,
    walked: 0, still: 0, waited: seat ? SETTLE : 0, side: 1, seat, seatYaw: w.yaw, seatCost: seat ? w.cost(seat) : 0, seatFrom: { x, z }, play: null, turn: 0,
  };
}

export function petStep(was: Pet | null, w: PetWorld): Pet {
  const end = was?.trail[was.trail.length - 1];
  if (!was || !end || dist(end, w.you) > LEAP) return petBeside(w);
  const p: Pet = { ...was };
  const step = dist(end, w.you);
  if (step > 1e-4) p.trail = [...was.trail, { x: w.you.x, z: w.you.z, d: end.d + step }];
  const D = p.trail[p.trail.length - 1].d;
  p.waited = w.you.moving ? 0 : was.waited + w.dt;

  if (w.held) {
    p.still += w.dt;
    p.moving = false;
    p.facing = w.yaw;
    return p;
  }

  const resting = p.waited >= SETTLE;
  const back = BACK[w.close];
  // still a way behind when you stopped: it comes the way you came
  const behind = D - p.c - back;
  let to: Spot | null = null;
  if (resting && behind < 1.5) {
    if (p.play && !w.toys.some((o) => o.what === p.play!.what)) p.play = null;
    if (w.toys.length > 0 && p.waited > NOTICE) {
      const done = p.play && p.play.since !== null && w.toys.length > 1 && p.play.what !== "nest" && w.t - p.play.since > (p.play.what === "mat" ? NAP_SECONDS : PLAY_SECONDS);
      if (done) p.turn += 1;
      if (!p.play || done) p.play = { what: w.toys[p.turn % w.toys.length].what, since: null };
    }
    const toy = p.play && w.toys.find((o) => o.what === p.play!.what);
    if (toy) {
      to = toy;
      p.seat = null;
    } else {
      const hidden = p.seat && p.seatYaw !== w.yaw;
      const taken = p.seat && (dist(p.seatFrom, w.you) > 0.3 || w.cost(p.seat) > p.seatCost + 1);
      if (!p.seat || hidden || taken) {
        p.seat = seatIn(w, p.at);
        p.seatYaw = w.yaw;
        p.seatCost = w.cost(p.seat);
        p.seatFrom = { x: w.you.x, z: w.you.z };
      }
      to = p.seat;
    }
  } else {
    if (p.play) p.turn += 1;
    p.play = null;
    p.seat = null;
  }

  // still in its yard when you set off: out by the gate first, and then after
  // you. If you have been in there yourself, the way you came will do
  const here = trailAt(p.trail, p.c);
  const near = w.gate !== null && dist(here, { x: w.gate.x, z: w.gate.z0 }) < 5;
  const inside = !to && w.gate !== null && levelWith(w.gate, was.at) && dist(was.at, { x: w.gate.x, z: w.gate.z0 }) < 7 && (was.at.x - w.gate.x) * (here.x - w.gate.x) < 0;
  if (!to && !inside && behind > 0) p.c = Math.min(D - back, p.c + Math.min(6, 0.4 + behind * 2.6) * w.dt);
  const on = trailAt(p.trail, p.c);
  let want: Spot = { x: 0, z: 0 };
  if (to || inside) {
    const leg = byGate({ x: on.x + p.off.x, z: on.z + p.off.z }, to ?? on, w.gate);
    want = { x: leg.x - on.x, z: leg.z - on.z };
  } else if (w.abreast && !near && LANE[w.close] > 0) { // one at a time through a gate
    // to the side that shows: straight behind you it would be hidden
    const fx = Math.sin(w.you.facing);
    const fz = Math.cos(w.you.facing);
    const lane = { x: -fz * LANE[w.close], z: fx * LANE[w.close] };
    const trailing = acrossBy({ x: -fx, z: -fz }, w.yaw);
    if (Math.abs(trailing) > 0.25) p.side = trailing * acrossBy(lane, w.yaw) >= 0 ? 1 : -1;
    want = { x: lane.x * p.side, z: lane.z * p.side };
  }
  const gap = dist(p.off, want);
  const go = Math.min(gap, (inside ? 2.4 : to ? 1.7 : 1.1) * w.dt);
  if (gap > 1e-6) p.off = { x: p.off.x + ((want.x - p.off.x) / gap) * go, z: p.off.z + ((want.z - p.off.z) / gap) * go };
  const at = { x: on.x + p.off.x, z: on.z + p.off.z };
  const gone = dist(was.at, at);
  p.at = at;
  p.walked = was.walked + gone;
  const walking = w.dt > 0 && gone / w.dt > 0.15;
  p.still = walking ? 0 : was.still + w.dt;
  p.moving = walking || (was.moving && p.still < 0.12);
  if (walking) p.facing = Math.atan2(at.x - was.at.x, at.z - was.at.z);
  else if (!p.moving) p.facing = p.play ? p.facing : (w.look ?? w.yaw);
  if (p.play && p.play.since === null && to && dist(at, to) < 0.02) p.play = { ...p.play, since: w.t };
  // what is behind it is of no more use
  const keep = p.trail.findIndex((q) => q.d > p.c - 0.5);
  if (keep > 1) p.trail = p.trail.slice(keep - 1);
  return p;
}

export const petPhase = (p: Pet) => (p.walked * Math.PI * 2) / strideOf("cat");

/* ---------- its corner ---------- */

/** what there is to do from where you stand, and the spot for each */
export function toysNear(you: Spot, nest: Spot | null, yard: Yard | null, has: { yarn: boolean; post: boolean; close: Closeness }): PetWorld["toys"] {
  if (!nest || !yard || dist(you, nest) > REACH) return [];
  const { yarn, post, mat } = yard;
  return [
    ...(has.yarn ? [{ what: "yarn" as const, x: yarn.x - 0.5, z: yarn.z + 0.5 }] : []),
    ...(has.post ? [{ what: "post" as const, x: post.x + 0.25, z: post.z + 0.25 }] : []),
    // curled up it is drawn upwards from its paws, so those go well forward;
    // and the yarn has a corner of the mat to itself
    ...(has.close >= 2 ? [{ what: "mat" as const, x: mat.x + mat.hw * 0.4 - (has.yarn ? 0.2 : 0), z: mat.z + mat.hd * 0.4 + (has.yarn ? 0.2 : 0) }] : []),
    { what: "nest" as const, x: nest.x + 0.15, z: nest.z + 0.15 },
  ];
}
