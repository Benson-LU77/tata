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
  /** on the way back to where it stands */
  back: boolean;
  /** how far you have come: it turns the wheels */
  rode: number;
  /** stood where it was again, since when */
  parked: number | null;
};
type Riding = { at: Spot; path: Spot[]; since: number; facing: number; bench?: Spot; asked?: number; ride?: Ride };

export const RIDE_SPEED = 4.6;
/** seconds to get on, and to put it back and get off */
export const MOUNT = HOP + SINK;
const DISMOUNT = 0.5;

const dist = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z);
const between = (a: Spot, b: Spot, k: number): Spot => ({ x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k });

/** once round, by the road of the month it is nearest to */
export function lapOf(plan: CityPlan, park: Spot, way: Way): Spot[] {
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
  const stops = [on, ...corners.slice(next), ...corners.slice(0, next), on, park];
  return stops.flatMap((s, i) => way(i === 0 ? park : stops[i - 1], s));
}

/** in the saddle, with the whole round ahead of you */
export function mount<T extends Riding>(o: T, plan: CityPlan, way: Way): T {
  const park = o.bench ?? o.at;
  const path = lapOf(plan, park, way);
  const ahead = path.find((p) => dist(p, park) > 0.1) ?? park;
  return {
    ...o, path, facing: Math.atan2(ahead.x - park.x, ahead.z - park.z),
    ride: { foot: { ...o.at }, goal: null, back: false, rode: 0, parked: null },
  };
}

/** over there instead, and then home with it */
export function rideTo<T extends Riding>(o: T, to: Spot, way: Way): T {
  if (!o.ride || o.ride.parked !== null) return o;
  const goal = { x: to.x, z: to.z };
  const park = o.bench ?? o.at;
  return { ...o, asked: undefined, path: [...way(o.at, goal).slice(0, -1), goal, ...way(goal, park)], ride: { ...o.ride, goal, back: false } };
}

/** one step on. `over` once you may get off */
export function rideOn<T extends Riding>(was: T, way: Way, t: number, dt: number): { outing: T; moving: boolean; over: boolean } {
  const park = was.bench ?? was.at;
  const ride = { ...was.ride! };
  const o = { ...was, ride };
  if (ride.parked !== null) {
    // off, on the side you came from
    const k = Math.min(1, (t - ride.parked) / DISMOUNT);
    return { outing: o, moving: false, over: k >= 1 };
  }
  const age = t - o.since;
  if (age < MOUNT) return { outing: { ...o, at: between(ride.foot, park, Math.min(1, age / HOP)) }, moving: false, over: false };
  if (o.asked !== undefined && !ride.back) {
    o.path = way(o.at, park);
    Object.assign(ride, { goal: null, back: true });
  }
  const path = [...o.path];
  const at = { ...o.at };
  const left0 = path.reduce((sum, p, i) => sum + dist(i ? path[i - 1] : at, p), 0);
  // pushing off, and braking
  const pace = Math.min(1, 0.25 + (age - MOUNT) / 0.9, 0.25 + left0 / 2.5);
  let left = RIDE_SPEED * pace * dt;
  let { facing } = o;
  while (path.length > 0) {
    const d = dist(at, path[0]);
    if (d > 1e-6) facing = Math.atan2(path[0].x - at.x, path[0].z - at.z);
    if (d > left) {
      Object.assign(at, between(at, path[0], left / d));
      ride.rode += left;
      break;
    }
    left -= d;
    ride.rode += d;
    const been = path.shift()!;
    Object.assign(at, { x: been.x, z: been.z });
    if (been === ride.goal) ride.goal = null;
  }
  if (path.length === 0) ride.parked = t;
  return { outing: { ...o, at, path, facing }, moving: path.length > 0, over: false };
}
