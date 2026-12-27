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
