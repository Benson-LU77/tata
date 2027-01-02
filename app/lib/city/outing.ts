/**
 * An evening out: you walk to the pictures and sit down, ride the tram to the
 * far end of its line, or stop and look up while the fireworks are on.
 *
 * Pure bookkeeping, a step at a time; the scene draws whatever it says.
 */

import type { CityPlan } from "./plan";
import { phaseToGo } from "./overture";
import { BLOCK_SPAN_X, BLOCK_SPAN_Z, roadFrom } from "./residents";
import { fireworksOn, tramAt, tramLine } from "./sprites/landmarks";
import { FLIGHT, RIDE_SECONDS, TOUCHDOWN, flightFrom, riderPoses } from "./sprites/turning";
import { BALLOON_DOWN, WHEEL_TURN, wheelBoards } from "./sprites/aloft";
import { SPRITES } from "./sprites/data";
import { throughGate } from "./stroll";
import { type Ride, mount, rideOn } from "./bicycle";
import { pedalPoses, ridePoses } from "./sprites/bicycle";
import { HOP } from "./hop";
import { GOING_IN, goingIn, homeOf } from "./home";
import { SLIDE_SECONDS, type Toy, toyPoses } from "./sprites/toys";

export type Spot = { x: number; z: number };
export type OutingId = "cinema" | "tram" | "fireworks" | "carousel" | "rocket" | "aurora"
  | "ferris" | "balloon" | "observatory" | "bench" | "stroll" | "house" | "bicycle" | Toy;
export type Outing = {
  id: OutingId;
  /** wait: on the platform; there: sat down, aboard, or looking up */
  phase: "walk" | "wait" | "there" | "home";
  at: Spot;
  path: Spot[];
  speed: number;
  /** when this phase began */
  since: number;
  /** which end of the line you got on at */
  end: -1 | 1;
  /** which side of the rails you wait and get off on: the one you are seen from */
  side?: -1 | 1;
  /** which way you look once you are there */
  facing: number;
  /** when it is over, once you are there */
  until?: number;
  /** how long that is, when it is not the usual */
  stay?: number;
  /** when you asked to get off, up where you cannot just step out */
  asked?: number;
  /** which bench: there are many. Or where the thing from the depot stands */
  bench?: Spot;
  /** once you are on the bicycle */
  ride?: Ride;
  /** and which way you were looking up the street when you went for it */
  ahead?: number;
  /** which horse you are on */
  horse?: number;
};
export type OutingPose = Spot & { y: number; facing: number; moving: boolean; phase: number };

const WALK = 2;
const HURRY = 4.5;
/** you stay for the whole programme, and a little of the next */
export const FILM_SECONDS = 45;
export const GAZE_SECONDS = 20;
export const BENCH_SECONDS = 60;
export const STARS_SECONDS = 40;
export const SWING_SECONDS = 30;
export const PIANO_SECONDS = 35;
/** at home, before you are off again */
export const HOME_SECONDS = 60;
/** where somebody sent you: a while on a street, longer in the cat's yard */
export const STROLL_SECONDS = 25;
export const YARD_SECONDS = 60;
/** up, a while over the roofs, and down again */
export const BALLOON_SECONDS = BALLOON_DOWN * 2 + 26;
/** how long each one lasts, if you let it */
const STAY: Record<OutingId, number> = {
  cinema: FILM_SECONDS, carousel: RIDE_SECONDS, rocket: FLIGHT, aurora: GAZE_SECONDS, fireworks: Infinity, tram: Infinity,
  ferris: WHEEL_TURN * 2, balloon: BALLOON_SECONDS, observatory: STARS_SECONDS, bench: BENCH_SECONDS,
  stroll: STROLL_SECONDS, house: HOME_SECONDS, bicycle: Infinity, swing: SWING_SECONDS, slide: HOP + SLIDE_SECONDS, piano: PIANO_SECONDS,
};
/** things you look up at from wherever you are */
export const overhead = (id: OutingId) => id === "fireworks" || id === "aurora";
/** up there is no getting off, until it is down again; nor off a tram between
 *  its two stops, nor off the bicycle until it is back where it stands */
export const airborne = (o: Outing, t: number) =>
  o.phase === "there" &&
  (o.id === "rocket" ? t - o.since < TOUCHDOWN
    : o.id === "tram" ? Math.abs(tramAt(t)) < 1 - 1e-6
    : o.id === "bicycle" ? (o.ride?.parked ?? null) === null
    : (o.id === "ferris" || o.id === "balloon") && t < (o.until ?? Infinity));
/** asked to get off up there: the wheel lets you out next time round, the
 *  balloon starts down at once. The tram goes on to its stop, and the rocket
 *  goes where it goes. The bicycle is taken home first */
export function letDown(o: Outing, t: number): Outing {
  if (o.id === "rocket" || !airborne(o, t)) return o;
  if (o.id === "tram" || o.id === "bicycle") return { ...o, asked: t };
  const soonest = o.id === "ferris" ? o.since + Math.max(1, Math.ceil((t - o.since) / WHEEL_TURN)) * WHEEL_TURN : t + BALLOON_DOWN;
  return { ...o, asked: t, until: Math.min(o.until ?? Infinity, soonest) };
}
/** the balloon is wanted on the ground: somebody is on the way to it, or it is
 *  nearly time to get out */
export const balloonDown = (o: Outing | null, t: number) =>
  o?.id === "balloon" && (o.phase === "walk" || o.phase === "wait" || (o.phase === "there" && t >= (o.until ?? Infinity) - BALLOON_DOWN));
/** in your own house, out of sight */
export const indoors = (o: Outing | null, t: number) => o?.id === "house" && o.phase === "there" && t - o.since >= GOING_IN;
/** part of the picture: in a seat, on a horse, at a window */
export const aboard = (o: Outing) => o.phase === "there" && !overhead(o.id) && o.id !== "stroll";

const dist = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z);
const lengthOf = (from: Spot, path: Spot[]) =>
  path.reduce((sum, p, i) => sum + dist(i === 0 ? from : path[i - 1], p), 0);

/* ---------- getting there ---------- */

const GRID = 0.5;
/** the road round a month, and the grass past it that joins it to the next
 *  one, or ends in the sea */
const PAVED = 3;
const GRASS = 4.5;

/** what a step on this spot costs: roads are cheap, plots are not, a building
 *  is out of the question if there is any other way, and the sea is no way */
function footing(plan: CityPlan, things: Spot[], from: Spot, to: Spot): (p: Spot) => number {
  // a big city asks this a hundred thousand times: look only next door
  const PATCH = 3;
  const patch = (x: number, z: number) => Math.floor(x / PATCH) * 4096 + Math.floor(z / PATCH);
  const sorted = <T extends Spot>(all: T[], reach: (o: T) => number) => {
    const near = new Map<number, T[]>();
    for (const o of all) {
      const e = reach(o);
      for (let i = Math.floor((o.x - e) / PATCH); i <= Math.floor((o.x + e) / PATCH); i += 1)
        for (let j = Math.floor((o.z - e) / PATCH); j <= Math.floor((o.z + e) / PATCH); j += 1) {
          const k = i * 4096 + j;
          const list = near.get(k);
          if (list) list.push(o);
          else near.set(k, [o]);
        }
    }
    return near;
  };
  const lots = sorted(plan.lots, (l) => l.half + 0.4);
  const clutter = sorted(things, () => 0.9);
  return (p) => {
    const here = patch(p.x, p.z);
    const ending = Math.min(dist(p, from), dist(p, to)) < 1.5;
    // how deep into a building's ground: the gap between two is a squeeze, and
    // through one is only for a seat walled in on every side
    let deep = 0;
    if (!ending)
      for (const l of lots.get(here) ?? []) {
        const over = l.half + 0.4 - Math.max(Math.abs(l.x - p.x), Math.abs(l.z - p.z));
        if (over > 0) deep = Math.max(deep, over > 0.35 ? 60 : 5);
      }
    let off = Infinity;
    for (const b of plan.blocks)
      off = Math.min(off, Math.max(b.x - p.x, p.x - b.x - BLOCK_SPAN_X, b.z - p.z, p.z - b.z - BLOCK_SPAN_Z));
    // the platform lies past the paving: straight down to it, and straight back
    const landing = [from, to].some((e) => Math.abs(p.x - e.x) < 1 && Math.abs(p.z - e.z) < 3);
    if (off > GRASS && !landing) return Infinity;
    const crowded = !ending && (clutter.get(here) ?? []).some((o) => Math.abs(o.x - p.x) < 0.9 && Math.abs(o.z - p.z) < 0.9);
    return (off < 0 ? 2.5 : off > PAVED ? 1.3 : 1) + (crowded ? 4 : 0) + deep;
  };
}

/** the way from here to there: round the buildings, along the streets when
 *  there is one going that way */
export const wayTo = (plan: CityPlan, things: Spot[], from: Spot, to: Spot): Spot[] =>
  throughGate(plan, from, to, (a, b) => roadTo(plan, things, a, b));

function roadTo(plan: CityPlan, things: Spot[], from: Spot, to: Spot): Spot[] {
  const cost = footing(plan, things, from, to);
  const xs = [from.x, to.x, ...plan.blocks.flatMap((b) => [b.x, b.x + BLOCK_SPAN_X])];
  const zs = [from.z, to.z, ...plan.blocks.flatMap((b) => [b.z, b.z + BLOCK_SPAN_Z])];
  const x0 = Math.min(...xs) - 5;
  const z0 = Math.min(...zs) - 5;
  const w = Math.ceil((Math.max(...xs) + 5 - x0) / GRID) + 1;
  const h = Math.ceil((Math.max(...zs) + 5 - z0) / GRID) + 1;
  const spot = (i: number): Spot => ({ x: x0 + (i % w) * GRID, z: z0 + Math.floor(i / w) * GRID });
  const cell = (p: Spot) => Math.round((p.x - x0) / GRID) + Math.round((p.z - z0) / GRID) * w;
  const start = cell(from);
  const goal = cell(to);
  const best = new Float32Array(w * h).fill(Infinity);
  const came = new Int32Array(w * h).fill(-1);
  const price = new Float32Array(w * h).fill(-1);
  // buckets a quarter unit wide: a queue without the queue. Ranked by the
  // whole trip, what is walked plus what is left as the crow flies
  const buckets: number[][] = [];
  const rank = (i: number) => Math.floor((best[i] + dist(spot(i), spot(goal))) * 4);
  const push = (i: number, from: number) => (buckets[Math.max(from, rank(i))] ??= []).push(i);
  best[start] = 0;
  push(start, 0);
  for (let q = rank(start); q < buckets.length && best[goal] * 4 >= q; q += 1) {
    const bucket = buckets[q];
    if (!bucket) continue;
    for (let n = 0; n < bucket.length; n += 1) {
      const i = bucket[n];
      if (rank(i) < q) continue; // reached a shorter way since
      const cx = i % w;
      const cz = Math.floor(i / w);
      for (let dz = -1; dz <= 1; dz += 1) {
        for (let dx = -1; dx <= 1; dx += 1) {
          const nx = cx + dx;
          const nz = cz + dz;
          if ((dx === 0 && dz === 0) || nx < 0 || nz < 0 || nx >= w || nz >= h) continue;
          const j = nz * w + nx;
          if (price[j] < 0) price[j] = cost(spot(j));
          const d = best[i] + Math.hypot(dx, dz) * GRID * price[j];
          if (d < best[j]) {
            best[j] = d;
            came[j] = i;
            push(j, q);
          }
        }
      }
    }
  }
  if (!Number.isFinite(best[goal])) return [to];
  const steps: Spot[] = [to];
  for (let i = came[goal]; i >= 0 && i !== start; i = came[i]) steps.unshift(spot(i));
  // pulled tight: a corner stays only if cutting it would cost more
  const straight = (a: Spot, b: Spot) => {
    const n = Math.max(1, Math.ceil(dist(a, b) / 0.3));
    let sum = 0;
    for (let k = 1; k <= n; k += 1) sum += cost({ x: a.x + ((b.x - a.x) * k) / n, z: a.z + ((b.z - a.z) * k) / n });
    return (sum * dist(a, b)) / n;
  };
  const out: Spot[] = [];
  let a = from;
  for (let i = 0; i < steps.length; ) {
    let far = i;
    const first = straight(a, steps[i]);
    let along = Number.isFinite(first) ? first : dist(a, steps[i]) * 4;
    for (let j = i + 1; j < Math.min(steps.length, i + 90); j += 1) {
      // a grid step may graze a corner: count it as the walk it is
      const leg = straight(steps[j - 1], steps[j]);
      along += Number.isFinite(leg) ? leg : dist(steps[j - 1], steps[j]) * 4;
      const cut = straight(a, steps[j]);
      if (Number.isFinite(cut) && cut <= along + 0.05) far = j;
    }
    out.push(steps[far]);
    a = steps[far];
    i = far + 1;
  }
  return out;
}

const paceFor = (from: Spot, path: Spot[]) => Math.min(HURRY, Math.max(WALK, lengthOf(from, path) / 9));

/* ---------- the evening itself ---------- */

/** where you stand for a car that is `where` along its line: just past its
 *  nose, at the stop it left or the one it is coming to, and a step to the side
 *  you are seen from. Anywhere nearer and the car would hide you */
const footOf = (plan: CityPlan, where: number, side: -1 | 1 = 1): Spot => {
  const line = tramLine(plan.blocks[plan.blocks.length - 1]);
  return { x: line.mid + where * (line.reach + 2.5), z: line.z + side * 0.9 };
};
/** standing at this end, doors open, for a moment yet */
const boarding = (t: number, end: -1 | 1) => Math.abs(tramAt(t) - end) < 1e-6 && Math.abs(tramAt(t + 1) - end) < 1e-6;

/** set out. `goal` is the seat, for the pictures; the sky knows where it is, and
 *  the tram wants only the side of its rails that `goal` is on */
export function setOut(id: OutingId, plan: CityPlan, things: Spot[], from: Spot, goal: Spot, t: number): Outing {
  const base = { id, at: { ...from }, since: t, end: 1 as -1 | 1, facing: Math.PI };
  if (overhead(id)) {
    return { ...base, phase: "there", path: [], speed: WALK, facing: Math.atan2(goal.x - from.x, goal.z - from.z) };
  }
  if (id !== "tram") {
    const path = wayTo(plan, things, from, goal);
    return { ...base, phase: "walk", path, speed: paceFor(from, path) };
  }
  const side = goal.z < tramLine(plan.blocks[plan.blocks.length - 1]).z ? -1 : 1;
  // whichever end has you aboard sooner
  const [soonest] = ([1, -1] as const)
    .map((end) => {
      const path = wayTo(plan, things, from, footOf(plan, end, side));
      const speed = paceFor(from, path);
      let on = t + lengthOf(from, path) / speed;
      while (!boarding(on, end)) on += 0.25;
      return { end, path, speed, on };
    })
    .sort((a, b) => a.on - b.on);
  return { ...base, phase: "walk", side, end: soonest.end, path: soonest.path, speed: soonest.speed, facing: (-soonest.end * Math.PI) / 2 };
}

/** to some spot on the street, by a way already found */
export const setOff = (id: OutingId, from: Spot, path: Spot[], t: number): Outing =>
  ({ id, phase: "walk", at: { ...from }, path, speed: paceFor(from, path), since: t, end: 1, facing: 0 });

/** enough for tonight: back to your own round, from wherever you are */
export function headHome(o: Outing, plan: CityPlan, things: Spot[], home: number, t: number): Outing {
  const path = wayTo(plan, things, o.at, roadFrom(plan, home, o.at));
  // clear of the car first, or it hides you the moment you are down
  if (o.id === "tram" && aboard(o)) path.unshift({ x: o.at.x + Math.sign(tramAt(t)) * 0.9, z: o.at.z });
  return { ...o, phase: "home", path, speed: paceFor(o.at, path), since: t };
}

/** the city was laid out afresh around you, and the place you went to may stand
 *  somewhere else now: aboard, you go with it; on the way there, you turn back */
export function carried(
  o: Outing, moved: Spot, plan: CityPlan, things: Spot[], home: number, t: number,
): Outing {
  if (overhead(o.id) || o.phase === "home" || Math.hypot(moved.x, moved.z) < 0.01) return o;
  if (!aboard(o)) return headHome(o, plan, things, home, t);
  return { ...o, at: { x: o.at.x + moved.x, z: o.at.z + moved.z } };
}

/** one step on. `done` once you are back on the road of your own month */
export function goOn(
  o: Outing, plan: CityPlan, things: Spot[], home: number, t: number, dt: number,
  /** the balloon is down */ landed = false,
): { outing: Outing; pose: OutingPose; done: boolean } {
  const still = (n: Outing): { outing: Outing; pose: OutingPose; done: boolean } => ({
    outing: n, pose: { ...n.at, y: 0, facing: n.facing, moving: false, phase: 0 }, done: false,
  });
  if (o.phase === "walk" || o.phase === "home") {
    const path = [...o.path];
    const at = { ...o.at };
    let left = o.speed * dt;
    let facing = o.facing;
    while (path.length > 0) {
      const d = dist(at, path[0]);
      if (d > 1e-6) facing = Math.atan2(path[0].x - at.x, path[0].z - at.z);
      if (d > left) {
        at.x += ((path[0].x - at.x) / d) * left;
        at.z += ((path[0].z - at.z) / d) * left;
        break;
      }
      left -= d;
      Object.assign(at, path.shift());
    }
    if (path.length > 0) {
      const togo = lengthOf(at, path);
      return { outing: { ...o, at, path }, pose: { ...at, y: 0, facing, moving: true, phase: phaseToGo(togo) }, done: false };
    }
    if (o.phase === "home") return { outing: { ...o, at, path }, pose: { ...at, y: 0, facing, moving: false, phase: 0 }, done: true };
    const waits = o.id === "tram" || o.id === "rocket" || o.id === "ferris" || o.id === "balloon";
    return still({ ...o, at, path, phase: waits ? "wait" : "there", since: t, until: t + (o.stay ?? STAY[o.id]) });
  }
  // the rocket may be out on its own round: it is back in a moment
  if (o.phase === "wait") {
    const ready = o.id === "rocket" ? flightFrom(t, null) === null : o.id === "ferris" ? wheelBoards(t) : o.id === "balloon" ? landed : boarding(t, o.end);
    return still(ready ? { ...o, phase: "there", since: t, until: t + STAY[o.id] } : o);
  }
  if (o.id === "tram") {
    const where = tramAt(t);
    const n = { ...o, at: footOf(plan, where, o.side) };
    return still(Math.abs(where + o.end) < 1e-6 ? headHome(n, plan, things, home, t) : n);
  }
  const house = o.id === "house" ? homeOf(plan.blocks) : null;
  if (house && t <= (o.until ?? Infinity)) {
    // up the step and in at the door
    const age = t - o.since;
    const n = { ...o, at: goingIn(house, age), facing: Math.PI };
    return { outing: n, pose: { ...n.at, y: 0, facing: n.facing, moving: age < GOING_IN, phase: phaseToGo(n.at.z - house.sill.z) }, done: false };
  }
  if (o.id === "bicycle") {
    const way = (a: Spot, b: Spot) => wayTo(plan, things.filter((s) => dist(s, o.bench ?? o.at) > 0.1), a, b);
    const { outing, moving, over: off } = rideOn(o.ride ? o : mount(o, plan, way), way, t, dt);
    if (off) return still(headHome(outing, plan, things, home, t));
    return { outing, pose: { ...outing.at, y: 0, facing: outing.facing, moving, phase: 0 }, done: false };
  }
  const over = t > (o.until ?? o.since + STAY[o.id]) || (o.id === "fireworks" && !fireworksOn(t));
  return still(over ? headHome(o, plan, things, home, t) : o);
}

/* ---------- how you look, out there ---------- */

/** you from behind a chair back, you with your head tipped back, and as much
 *  of you as a tram window shows: cut from your own frames, so whatever the
 *  Mirror put on you comes along */
export function outingFrames(you: Record<string, string[]>): Record<string, string[]> {
  const out: Record<string, string[]> = {
    hero_window: [".4443.", ".8444.", ".2222.", "844443", ".6166.", ".5665."],
    // leaning out of a cabin or a basket, there is a little more to see
    hero_ride: ["..00000..", ".0884430.", ".0844430.", ".0222220.", "088444330", ".0616160.", ".0666660.", ".0559950."],
  };
  // on a bench, facing us: the lap goes, the shoes stay on the ground
  const sat = (rows: string[]) => [...rows.slice(0, 16), rows[18], ...rows.slice(20)];
  out.hero_bench = sat(you.you_S_i);
  out.hero_bench_N = sat(you.you_N_i); // and from behind
  for (const dir of ["S", "E", "N"]) {
    const rows = you[`you_${dir}_i`];
    out[`hero_sit_${dir}`] = rows.slice(0, 15);
    // at a rail: as much of you as shows above it, looking up
    out[`hero_rail_${dir}`] = [...rows.slice(0, 11), ...rows.slice(12, 17)];
    // the head comes down between the shoulders by a row
    out[`you_up_${dir}`] = [...rows.slice(0, 11), ...rows.slice(12)];
  }
  return { ...out, ...toyPoses(you), ...riderPoses(you), ...ridePoses(you), ...pedalPoses(you) };
}

/** does the drawing have anything at this pixel, counted from its top left */
export function inked(name: string, col: number, row: number, mirror: number): boolean {
  const rows = SPRITES[name];
  const line = rows?.[row];
  if (!line) return false;
  const ch = line[mirror ? line.length - 1 - col : col];
  return ch !== undefined && ch !== ".";
}
