/**
 * Picking a thing up and putting it down: which days have room for it, and
 * which of them is under it now.
 */
import { CELL, type CityPlan } from "./plan";

export type Ground = { x: number; z: number };
/** somewhere to put a thing down; the days it takes up, when not just its own */
export type Room = Ground & { days?: Ground[] };
const daysOf = (c: Room): Ground[] => c.days ?? [c];

/** how far from the middle of a day you may let go and still land on it */
export const DROP_REACH = CELL * 1.1;

const within = (a: Ground, b: Ground) => Math.max(Math.abs(a.x - b.x), Math.abs(a.z - b.z)) < CELL / 2;

/** every day with no building on it, nothing of yours standing there, and
 *  that is not the plot waiting for tonight's page */
export function openCells(plan: CityPlan, standing: Ground[]): Ground[] {
  const full = [...plan.lots, ...standing, ...(plan.tonight ? [plan.tonight] : [])];
  return plan.blocks.flatMap((b) =>
    Array.from({ length: 42 }, (_, i) => ({
      x: b.x + ((i % 7) + 0.5) * CELL,
      z: b.z + (Math.floor(i / 7) + 0.5) * CELL,
    })).filter((c) => !full.some((o) => within(o, c))),
  );
}

/** the open day a finger is on, when it is on one */
export const cellUnder = (cells: Room[], at: Ground): Room | null => cells.find((c) => daysOf(c).some((d) => within(at, d))) ?? null;

/** how far past a month's edge the middle of the screen may go: the shore, the
 *  dome beyond it and plenty of sky, but never open space alone */
const LEASH = CELL * 2;

/** how far the opening leans from the middle of the city (0) to the plot that
 *  waits (1): never so little that a narrow screen cuts the plot off.
 *  `half` is half the width of the view, in metres */
export function openingLean(from: Ground, pages: number, yaw: number, half: number): number {
  const far = Math.hypot(from.x, from.z);
  const near = pages <= 14 ? 0.45 : Math.max(0.45, 1 - 3 / Math.max(3, far));
  const across = Math.abs(from.x * Math.cos(yaw) - from.z * Math.sin(yaw));
  const room = Math.max(0.5, half - 3); // half a plot, seen by its corner, and a little air
  return across > room ? Math.max(near, 1 - room / across) : near;
}

/** keep the camera by the city. A shot that was already further out may come
 *  back from there in its own time, only not go further */
export function tether(plan: CityPlan, to: Ground, was: Ground): Ground {
  const pull = (p: Ground) => {
    let best = { at: p, d: plan.blocks.length > 0 ? Infinity : 0 };
    for (const b of plan.blocks) {
      const at = {
        x: Math.min(b.x + 7 * CELL + LEASH, Math.max(b.x - LEASH, p.x)),
        z: Math.min(b.z + 6 * CELL + LEASH, Math.max(b.z - LEASH, p.z)),
      };
      const d = Math.hypot(at.x - p.x, at.z - p.z);
      if (d < best.d) best = { at, d };
    }
    return best;
  };
  const next = pull(to);
  const out = pull(was).d;
  if (next.d <= out) return to;
  return out > 0 ? was : next.at;
}

export function nearestCell(cells: Room[], at: Ground, reach = DROP_REACH): Room | null {
  let best: Room | null = null;
  let bd = reach;
  for (const c of cells) {
    const d = Math.min(...daysOf(c).map((o) => Math.hypot(o.x - at.x, o.z - at.z)));
    if (d < bd) {
      bd = d;
      best = c;
    }
  }
  return best;
}

/** one byte a day for the ground to read: 128 open, 255 the one you are over */
export function cellMap(cells: Room[], over: Room | null = null): { data: Uint8Array; w: number; h: number; minX: number; minZ: number } {
  const at = (c: Room) => daysOf(c).map((d) => ({ col: Math.floor(d.x / CELL), row: Math.floor(d.z / CELL) }));
  const all = [...cells, ...(over ? [over] : [])].flatMap(at);
  const minX = Math.min(...all.map((d) => d.col), 0);
  const minZ = Math.min(...all.map((d) => d.row), 0);
  const w = Math.max(...all.map((d) => d.col), 0) - minX + 1;
  const h = Math.max(...all.map((d) => d.row), 0) - minZ + 1;
  const data = new Uint8Array(w * h);
  for (const d of cells.flatMap(at)) data[(d.row - minZ) * w + d.col - minX] = 128;
  if (over) for (const d of at(over)) data[(d.row - minZ) * w + d.col - minX] = 255;
  return { data, w, h, minX, minZ };
}
