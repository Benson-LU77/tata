/**
 * A turn on the bicycle: once round the month it stands by. Point somewhere
 * on the way and you ride there instead, and straight back. It is never left
 * anywhere but where you put it.
 */
import { HOP, SINK } from "./hop";
import type { CityPlan } from "./plan";
import { BLOCK_SPAN_X, BLOCK_SPAN_Z, roadFrom } from "./residents";

type Spot = { x: number; z: number };
type Way = (from: Spot, to: Spot) => Spot[];
export type Ride = {
  /** where you got on, beside it */
  foot: Spot;
  /** where you pointed, until you have been there */
  goal: Spot | null;
  /** when you got there, and rang the bell */
  rang: number | null;
  /** on the way back to where it stands */
  back: boolean;
  /** how far you have come: it turns the wheels */
  rode: number;
  /** stood where it was again, since when */
  parked: number | null;
  /** which way it faces when it stands there */
  stood: number;
};
type Riding = { at: Spot; path: Spot[]; since: number; facing: number; bench?: Spot; asked?: number; ride?: Ride; ahead?: number };

export const RIDE_SPEED = 4.6;
/** seconds to get on, and to put it back and get off */
export const MOUNT = HOP + SINK;
const DISMOUNT = 0.55;
/** how fast it comes round, and how wide it takes a corner */
const STEER = 6;
const CORNER = 1.1;

/** there: three rings of the bell, over your head, while it turns about */
const RINGS = 3;
const SWING = 0.2;
/** which side the bell has swung to, or nothing once it has rung */
export function bellAt(ride: Ride, t: number): 0 | 1 | null {
  if (ride.rang === null) return null;
  const n = Math.floor((t - ride.rang) / SWING + 1e-6);
  return n < 0 || n >= RINGS * 2 ? null : n % 2 ? 1 : 0;
}

const dist = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z);
const between = (a: Spot, b: Spot, k: number): Spot => ({ x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k });

/** turned from one heading towards another, by so much at the most */
function steer(from: number, to: number, most: number): number {
  const by = Math.atan2(Math.sin(to - from), Math.cos(to - from));
  return from + Math.max(-most, Math.min(most, by));
}

/** a way with its corners taken round, all but the one you pointed at */
function rounded(from: Spot, path: Spot[], goal: Spot | null = null): Spot[] {
  return path.flatMap((p, i) => {
    const [a, b] = [i ? path[i - 1] : from, path[i + 1]];
    if (!b || p === goal) return [p];
    const [before, after] = [dist(a, p), dist(p, b)];
    const r = Math.min(CORNER, before / 2, after / 2);
    if (r < 0.1) return [p];
    const [s, e] = [between(p, a, r / before), between(p, b, r / after)];
    return [0, 0.25, 0.5, 0.75, 1].map((k) => between(between(s, p, k), between(p, e, k), k));
  });
}

/** once round, by the road of the month it is nearest to. `ahead`: whichever
 *  way round sets off nearer to there, or else the way it `faces` */
export function lapOf(plan: CityPlan, park: Spot, way: Way, ahead?: number, faces = 0): Spot[] {
  const [near] = plan.blocks
    .map((_, i) => ({ i, on: roadFrom(plan, i, park) }))
    .sort((a, b) => dist(a.on, park) - dist(b.on, park));
  if (!near) return [park];
  const b = plan.blocks[near.i];
  const { on } = near;
  const out = roadFrom(plan, near.i, { x: b.x + BLOCK_SPAN_X * 2, z: b.z + BLOCK_SPAN_Z * 0.5 }).x - b.x - BLOCK_SPAN_X;
  const [x0, x1, z0, z1] = [b.x - out, b.x + BLOCK_SPAN_X + out, b.z - out, b.z + BLOCK_SPAN_Z + out];
  // the near side first, where it can be seen
  const corners = [{ x: x1, z: z1 }, { x: x1, z: z0 }, { x: x0, z: z0 }, { x: x0, z: z1 }];
  const next = Math.abs(on.z - z1) < 1e-6 ? 0 : Math.abs(on.x - x1) < 1e-6 ? 1 : Math.abs(on.z - z0) < 1e-6 ? 2 : 3;
  const round = [...corners.slice(next), ...corners.slice(0, next)];
  const along = (c: Spot) => {
    const to = Math.atan2(c.x - on.x, c.z - on.z);
    return Math.cos(to - (ahead ?? 0)) + 0.5 * Math.cos(to - faces);
  };
  if (ahead !== undefined && along(round[3]) > along(round[0]) + 1e-6) round.reverse();
  const stops = [on, ...round, on, park];
  return stops.flatMap((s, i) => way(i === 0 ? park : stops[i - 1], s));
}

/** in the saddle, with the whole round ahead of you */
export function mount<T extends Riding>(o: T, plan: CityPlan, way: Way): T {
  const park = o.bench ?? o.at;
  return {
    ...o, path: rounded(park, lapOf(plan, park, way, o.ahead, o.facing)),
    ride: { foot: { ...o.at }, goal: null, rang: null, back: false, rode: 0, parked: null, stood: o.facing },
  };
}

/** over there instead, and then home with it */
export function rideTo<T extends Riding>(o: T, to: Spot, way: Way): T {
  if (!o.ride || o.ride.parked !== null) return o;
  const goal = { x: to.x, z: to.z };
  const park = o.bench ?? o.at;
  const path = [...way(o.at, goal).slice(0, -1), goal, ...way(goal, park)];
  return { ...o, asked: undefined, path: rounded(o.at, path, goal), ride: { ...o.ride, goal, rang: null, back: false } };
}

/** one step on. `over` once you may get off */
export function rideOn<T extends Riding>(was: T, way: Way, t: number, dt: number): { outing: T; moving: boolean; over: boolean } {
  const park = was.bench ?? was.at;
  const ride = { ...was.ride! };
  const o = { ...was, ride };
  if (ride.parked !== null) {
    // off, on the side you came from
    const k = Math.min(1, (t - ride.parked) / DISMOUNT);
    return { outing: { ...o, facing: steer(o.facing, ride.stood, STEER * dt) }, moving: false, over: k >= 1 };
  }
  const age = t - o.since;
  if (age < MOUNT) return { outing: { ...o, at: between(ride.foot, park, Math.min(1, age / HOP)) }, moving: false, over: false };
  if (o.asked !== undefined && !ride.back) {
    o.path = rounded(o.at, way(o.at, park));
    Object.assign(ride, { goal: null, back: true });
  }
  const path = [...o.path];
  const at = { ...o.at };
  const left0 = path.reduce((sum, p, i) => sum + dist(i ? path[i - 1] : at, p), 0);
  // it comes round before it goes on, however sharp the turn
  const next = path.find((p) => dist(p, at) > 1e-3) ?? park;
  const ahead = dist(next, at) > 1e-3 ? Math.atan2(next.x - at.x, next.z - at.z) : o.facing;
  const facing = steer(o.facing, ahead, STEER * dt);
  // pushing off, and braking
  const pace = Math.min(1, 0.25 + (age - MOUNT) / 0.9, 0.25 + left0 / 2.5, Math.max(0.12, Math.cos(facing - ahead)));
  let left = RIDE_SPEED * pace * dt;
  while (path.length > 0) {
    const d = dist(at, path[0]);
    if (d > left) {
      Object.assign(at, between(at, path[0], left / d));
      ride.rode += left;
      break;
    }
    left -= d;
    ride.rode += d;
    const been = path.shift()!;
    Object.assign(at, { x: been.x, z: been.z });
    if (been === ride.goal) Object.assign(ride, { goal: null, rang: t });
  }
  if (path.length === 0) ride.parked = t;
  return { outing: { ...o, at, path, facing }, moving: path.length > 0, over: false };
}
