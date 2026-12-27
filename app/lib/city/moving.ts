/**
 * Picking a thing up and putting it down: which days have room for it, and
 * which of them is under it now.
 */
import { CELL, type CityPlan } from "./plan";

export type Ground = { x: number; z: number };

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
export const cellUnder = (cells: Ground[], at: Ground): Ground | null => cells.find((c) => within(at, c)) ?? null;

/** how far past a month's edge the middle of the screen may go: the shore, the
 *  dome beyond it and plenty of sky, but never open space alone */
const LEASH = CELL * 2;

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

export function nearestCell(cells: Ground[], at: Ground, reach = DROP_REACH): Ground | null {
  let best: Ground | null = null;
  let bd = reach;
  for (const c of cells) {
    const d = Math.hypot(c.x - at.x, c.z - at.z);
    if (d < bd) {
      bd = d;
      best = c;
    }
  }
  return best;
}

/** one byte a day for the ground to read: 128 open, 255 the one you are over */
export function cellMap(cells: Ground[]): { data: Uint8Array; w: number; h: number; minX: number; minZ: number } {
  const col = cells.map((c) => Math.floor(c.x / CELL));
  const row = cells.map((c) => Math.floor(c.z / CELL));
  const minX = Math.min(...col, 0);
  const minZ = Math.min(...row, 0);
  const w = Math.max(...col, 0) - minX + 1;
  const h = Math.max(...row, 0) - minZ + 1;
  const data = new Uint8Array(w * h);
  cells.forEach((_, i) => { data[(row[i] - minZ) * w + col[i] - minX] = 128; });
  return { data, w, h, minX, minZ };
}
