/**
 * Terrain — the island as data. A small R8 map (2 texels per world unit)
 * says what every patch of ground is: void (space), meadow, stone street,
 * or block plaza. The ground shader reads it to draw grass tone fields,
 * slab lines and an organic coastline; nothing here touches the network
 * and everything is deterministic (integer hashes, no Math.random).
 *
 * Size note: a decade of nightly writing is ~500×400 world units → a
 * 1000×800 R8 map = 0.8 MB. If a map would ever exceed 2048², switch to
 * sparse chunks — until then one texture is the simpler, faster answer.
 */

import type { CityPlan } from "./plan";
import { CELL } from "./plan";
import { capeOf, onCape, plotOf } from "./yard";

export const TERRAIN_RES = 2; // texels per world unit

export const T_VOID = 0;
export const T_GRASS = 1;
export const T_PATH = 2;
export const T_PLAZA = 3;
export const T_WATER = 4;
/** your cat's land, past where the coast would have run. Its edge is finer
 *  than this map: the shader draws it from the same formula */
export const T_CAPE = 5;

export type TerrainMap = {
  /** world position of texel (0,0) */
  minX: number;
  minZ: number;
  /** texel dimensions */
  w: number;
  h: number;
  /** world-space bounds of the whole map */
  worldW: number;
  worldH: number;
  data: Uint8Array;
};

/** deterministic 2D hash → [0,1) */
function ihash(x: number, z: number): number {
  let n = (Math.imul(x, 374761393) + Math.imul(z, 668265263)) >>> 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

/** smooth value noise over integer lattice of the given cell size */
function vnoise(x: number, z: number, cell: number): number {
  const gx = x / cell;
  const gz = z / cell;
  const xi = Math.floor(gx);
  const zi = Math.floor(gz);
  const fx = gx - xi;
  const fz = gz - zi;
  const sx = fx * fx * (3 - 2 * fx);
  const sz = fz * fz * (3 - 2 * fz);
  const a = ihash(xi, zi);
  const b = ihash(xi + 1, zi);
  const c = ihash(xi, zi + 1);
  const d = ihash(xi + 1, zi + 1);
  return a + (b - a) * sx + (c - a) * sz + (a - b - c + d) * sx * sz;
}

function stampOver(
  data: Uint8Array,
  w: number,
  h: number,
  originX: number,
  originZ: number,
  x0: number,
  z0: number,
  x1: number,
  z1: number,
  id: number,
) {
  const ax = Math.max(0, Math.floor((x0 - originX) * TERRAIN_RES));
  const az = Math.max(0, Math.floor((z0 - originZ) * TERRAIN_RES));
  const bx = Math.min(w, Math.ceil((x1 - originX) * TERRAIN_RES));
  const bz = Math.min(h, Math.ceil((z1 - originZ) * TERRAIN_RES));
  for (let tz = az; tz < bz; tz += 1) {
    for (let tx = ax; tx < bx; tx += 1) {
      data[tz * w + tx] = id;
    }
  }
}

/** ground a landmark needs outside its month: the footprint, and the z of the
 *  road its front path runs down to */
export type Plot = { x0: number; z0: number; x1: number; z1: number; doorX: number; roadZ: number };

export function terrainFor(plan: CityPlan, plots: Plot[] = [], yard = false): TerrainMap {
  const cape = yard ? capeOf(plan.blocks) : null; // your cat's
  const plot = yard ? plotOf(plan.blocks) : null; // and yours
  const b = plan.bounds;
  let minX = b.minX;
  let maxX = b.maxX;
  let minZ = b.minZ;
  let maxZ = b.maxZ;
  for (const block of plan.blocks) {
    minX = Math.min(minX, block.x - CELL);
    maxX = Math.max(maxX, block.x + 8.5 * CELL);
    minZ = Math.min(minZ, block.z - CELL);
    maxZ = Math.max(maxZ, block.z + 7.5 * CELL);
  }
  for (const p of plots) {
    minX = Math.min(minX, p.x0);
    maxX = Math.max(maxX, p.x1);
    minZ = Math.min(minZ, p.z0);
    maxZ = Math.max(maxZ, p.z1);
  }
  for (const c of [cape, plot]) {
    if (!c) continue;
    minX = Math.min(minX, c.x - c.rx);
    maxX = Math.max(maxX, c.x + c.rx);
  }
  const span = Math.max(maxX - minX, maxZ - minZ);
  const margin = Math.min(20, Math.max(6, span * 0.16));
  const pad = margin + 4; // room for the noisy coastline to breathe
  const w = Math.ceil((maxX - minX + pad * 2) * TERRAIN_RES);
  const h = Math.ceil((maxZ - minZ + pad * 2) * TERRAIN_RES);
  const originX = minX - pad;
  const originZ = minZ - pad;
  const data = new Uint8Array(w * h);

  /* One island per month. Each block's ring road plus a shore is land;
     between islands the wandering coastline leaves straits of night sea —
     narrow enough to shoal together in places, the way months touch.
     Nothing here migrates data: blocks and cells are indices, and every
     ornament keeps standing on its own island's shore. */
  const rects = plan.blocks.map((bl) => ({
    x0: bl.x - 0.85 * CELL,
    x1: bl.x + 7.85 * CELL,
    z0: bl.z - 0.85 * CELL,
    z1: bl.z + 6.85 * CELL,
  }));
  // the public works stand north of their month: the coast bulges out to
  // carry them, so nothing is built on open water
  for (const p of plots) rects.push({ x0: p.x0, x1: p.x1, z0: p.z0, z1: Math.max(p.z1, p.roadZ) });
  const distTo = (x: number, z: number) => {
    let best = Infinity;
    for (const r of rects) {
      const dx = Math.max(r.x0 - x, 0, x - r.x1);
      const dz = Math.max(r.z0 - z, 0, z - r.z1);
      const d = Math.max(dx, dz) + Math.hypot(dx, dz) * 0.3;
      if (d < best) best = d;
    }
    return best;
  };
  const SHORE = 0.62 * CELL; // grass past the ring road (keeps the billboard dry)
  for (let tz = 0; tz < h; tz += 1) {
    for (let tx = 0; tx < w; tx += 1) {
      const x = originX + (tx + 0.5) / TERRAIN_RES;
      const z = originZ + (tz + 0.5) / TERRAIN_RES;
      const d = distTo(x, z);
      // the coastline wanders: the shore swells and thins with the noise
      const coast = SHORE * (0.55 + 1.15 * vnoise(x, z, 9));
      if (d < coast) {
        data[tz * w + tx] = T_GRASS;
        continue;
      }
      // beyond the shore: night sea, thinning to open space at the rim
      const sea = Math.min(margin, 3.4 * CELL) * (0.55 + 0.75 * vnoise(x + 57, z - 31, 13));
      if (d < coast + sea) data[tz * w + tx] = T_WATER;
      if (!cape || !plot) continue;
      const past = (c: typeof cape) => Math.max(Math.abs(x - c.x) - c.rx, Math.abs(z - c.z) - c.rz);
      if (onCape(cape, x, z) || onCape(plot, x, z)) data[tz * w + tx] = T_CAPE;
      // the sea goes round them, as wide as anywhere else
      else if (Math.min(past(cape), past(plot)) < sea) data[tz * w + tx] = T_WATER;
    }
  }

  // causeways: each month reaches the next across its strait
  for (let i = 0; i + 1 < plan.blocks.length; i += 1) {
    const a = plan.blocks[i];
    const b = plan.blocks[i + 1];
    const HALF = 0.32 * CELL;
    if (Math.abs(a.z - b.z) < 0.1) {
      const [w0, w1] = a.x < b.x ? [a, b] : [b, a];
      const zc = a.z + 3 * CELL;
      stampOver(data, w, h, originX, originZ, w0.x + 7.85 * CELL, zc - HALF, w1.x - 0.85 * CELL, zc + HALF, T_PATH);
    } else {
      const [n0, n1] = a.z < b.z ? [a, b] : [b, a];
      const xc = a.x + 3.5 * CELL;
      stampOver(data, w, h, originX, originZ, xc - HALF, n0.z + 6.85 * CELL, xc + HALF, n1.z - 0.85 * CELL, T_PATH);
    }
  }

  // a front path from each landmark's door to the ring road
  for (const p of plots) {
    stampOver(data, w, h, originX, originZ, p.doorX - 0.75, p.z1 - 0.5, p.doorX + 0.75, p.roadZ + 0.5, T_PATH);
  }

  // where two shores have closed around a scrap of sea it is no strait any
  // more, only a black hole in the ground: those fill in as meadow
  fillPuddles(data, w, h, Math.round(0.8 * TERRAIN_RES));

  // streets & plazas stamped over the meadow, block by block
  const stamp = (x0: number, z0: number, x1: number, z1: number, id: number) => {
    const ax = Math.max(0, Math.floor((x0 - originX) * TERRAIN_RES));
    const az = Math.max(0, Math.floor((z0 - originZ) * TERRAIN_RES));
    const bx = Math.min(w, Math.ceil((x1 - originX) * TERRAIN_RES));
    const bz = Math.min(h, Math.ceil((z1 - originZ) * TERRAIN_RES));
    for (let tz2 = az; tz2 < bz; tz2 += 1) {
      for (let tx2 = ax; tx2 < bx; tx2 += 1) {
        data[tz2 * w + tx2] = id;
      }
    }
  };
  for (const block of plan.blocks) {
    // the month plaza under the lots
    stamp(block.x - CELL * 0.25, block.z - CELL * 0.25, block.x + 7.25 * CELL, block.z + 6.25 * CELL, T_PLAZA);
    // a full ring road around every month — no block left half-framed
    const rx0 = block.x - CELL * 0.85;
    const rx1 = block.x + 7.85 * CELL;
    const rz0 = block.z - CELL * 0.85;
    const rz1 = block.z + 6.85 * CELL;
    // a day nobody wrote keeps its grass: the month starts as a garden, and
    // every page paves one more plot of it
    const built = new Set<string>();
    for (const l of [...plan.lots, ...(plan.tonight ? [plan.tonight] : [])]) {
      built.add(`${Math.floor((l.x - block.x) / CELL)},${Math.floor((l.z - block.z) / CELL)}`);
    }
    for (let row = 0; row < 6; row += 1) {
      for (let col = 0; col < 7; col += 1) {
        if (built.has(`${col},${row}`)) continue;
        const gx = block.x + col * CELL;
        const gz = block.z + row * CELL;
        stamp(gx + 0.5, gz + 0.5, gx + CELL - 0.5, gz + CELL - 0.5, T_GRASS);
      }
    }
    stamp(rx0, rz0, rx1, block.z - CELL * 0.15, T_PATH); // north
    stamp(rx0, block.z + 6.15 * CELL, rx1, rz1, T_PATH); // south
    stamp(rx0, rz0, block.x - CELL * 0.15, rz1, T_PATH); // west
    stamp(block.x + 7.15 * CELL, rz0, rx1, rz1, T_PATH); // east
  }

  return { minX: originX, minZ: originZ, w, h, worldW: w / TERRAIN_RES, worldH: h / TERRAIN_RES, data };
}

/** how many cells each one is from the nearest marked cell, diagonals as one */
function stepsFrom(marked: (i: number) => boolean, w: number, h: number): Uint16Array {
  const d = new Uint16Array(w * h).fill(65000);
  const near = (i: number, j: number) => {
    if (d[j] + 1 < d[i]) d[i] = d[j] + 1;
  };
  for (let i = 0; i < d.length; i += 1) {
    if (marked(i)) d[i] = 0;
    const x = i % w;
    if (x > 0) near(i, i - 1);
    if (i < w) continue;
    near(i, i - w);
    if (x > 0) near(i, i - w - 1);
    if (x < w - 1) near(i, i - w + 1);
  }
  for (let i = d.length - 1; i >= 0; i -= 1) {
    const x = i % w;
    if (x < w - 1) near(i, i + 1);
    if (i >= w * (h - 1)) continue;
    near(i, i + w);
    if (x > 0) near(i, i + w - 1);
    if (x < w - 1) near(i, i + w + 1);
  }
  return d;
}

/** water turns to grass, in place, unless it is part of the open sea: a pool
 *  with no way out does, and so does a slit no wider than twice `reach` */
export function fillPuddles(data: Uint8Array, w: number, h: number, reach = 0): void {
  const wet = (i: number) => data[i] === T_WATER || data[i] === 0;
  const shore = stepsFrom((i) => !wet(i), w, h);
  const open = new Uint8Array(w * h);
  const queue: number[] = [];
  const flood = (i: number) => {
    if (open[i] || shore[i] <= reach) return;
    open[i] = 1;
    queue.push(i);
  };
  for (let x = 0; x < w; x += 1) {
    flood(x);
    flood((h - 1) * w + x);
  }
  for (let z = 0; z < h; z += 1) {
    flood(z * w);
    flood(z * w + w - 1);
  }
  while (queue.length > 0) {
    const i = queue.pop()!;
    const x = i % w;
    if (x > 0) flood(i - 1);
    if (x < w - 1) flood(i + 1);
    if (i >= w) flood(i - w);
    if (i < w * (h - 1)) flood(i + w);
  }
  // the flood kept its distance from the shore: give it the last steps back
  const sea = stepsFrom((i) => open[i] === 1, w, h);
  for (let i = 0; i < data.length; i += 1) {
    if (wet(i) && sea[i] > reach) data[i] = T_GRASS;
  }
}
