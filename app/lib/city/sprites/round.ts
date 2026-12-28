/**
 * Things worked out in the round. Most of the city's drawings face whoever is
 * looking; a building has to stay put while the city turns under your finger,
 * so these are drawn afresh for wherever you are looking from, in the same
 * inks and on the same pixels as everything drawn by hand.
 */

import { inkAt } from "./ink";

/** drawn pixels to a world unit; TEXEL, which lives where these are gathered */
export const PX = 15;
export const SE = Math.sin(0.62);
export const CE = Math.cos(0.62);

export type V = [number, number, number];
const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const times = (a: V, k: number): V => [a[0] * k, a[1] * k, a[2] * k];
const plus = (a: V, b: V): V => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const crossed = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** the light stays where it is while the city turns, as it does on the towers:
 *  0 the walls to the front and back, 1 the ones in shade */
export type Lit = 0 | 1;
/** the ink at `s` along a face and `k` up it, or none */
export type Paint = (s: number, k: number, lit: Lit) => string | null;
/** a flat side, from its lower left corner as you stand before it */
export type Face = { o: V; a: V; b: V; paint: Paint };
/** somebody drawn flat, who always faces you: the middle of their last row */
export type Stand = { at: V; rows: string[]; mirror?: boolean };

/** four walls and a top */
export const box = (x: number, y: number, z: number, w: number, h: number, d: number, wall: Paint, top: Paint): Face[] => [
  { o: [x, y, z + d], a: [w, 0, 0], b: [0, h, 0], paint: wall },
  { o: [x + w, y, z + d], a: [0, 0, -d], b: [0, h, 0], paint: wall },
  { o: [x + w, y, z], a: [-w, 0, 0], b: [0, h, 0], paint: wall },
  { o: [x, y, z], a: [0, 0, d], b: [0, h, 0], paint: wall },
  { o: [x, y + h, z + d], a: [w, 0, 0], b: [0, 0, -d], paint: top },
];
/** a drawing for a face, a character to a drawn pixel, `h` world units high */
export const papered = (rows: string[], h: number): Paint => (s, k) =>
  rows[Math.min(rows.length - 1, Math.max(0, Math.floor((h - k) * CE * PX)))][Math.min(rows[0].length - 1, Math.max(0, Math.floor(s * PX)))];

/** the sheet each of them is drawn on, and how much of that is used. `foot`:
 *  how many rows are below the ground line at the middle of the thing */
export const SHEET = 128;
export type View = { w: number; h: number; foot: number };
const EMPTY = 46; // "."
const ink = new Uint8Array(SHEET * SHEET);
const bare = new Uint8Array(SHEET * SHEET);
const near = new Float32Array(SHEET * SHEET);

/** draw it as seen from `yaw`, with room for `ground` rows above the ground
 *  line. `lights`: what some of its characters stand for just now */
export function drawRound(
  into: Uint8Array, faces: Face[], stands: Stand[], yaw: number, wide: number, ground: number, lights: Record<string, string> = {},
): View {
  const right: V = [Math.cos(yaw), 0, -Math.sin(yaw)];
  const up: V = [-SE * Math.sin(yaw), CE, -SE * Math.cos(yaw)];
  const eye: V = [CE * Math.sin(yaw), SE, CE * Math.cos(yaw)];
  ink.fill(EMPTY);
  near.fill(-Infinity);
  for (const { o, a, b, paint } of faces) {
    const [la, lb] = [Math.sqrt(dot(a, a)), Math.sqrt(dot(b, b))];
    const [A, B] = [times(a, 1 / la), times(b, 1 / lb)];
    const n = crossed(A, B);
    const facing = dot(n, eye);
    if (facing < 1e-3) continue; // its back
    const lit: Lit = Math.abs(n[0]) > 0.5 || (n[1] > 0.1 && n[2] < -0.1) ? 1 : 0;
    const corners = [o, plus(o, a), plus(o, b), plus(plus(o, a), b)];
    const across = corners.map((p) => dot(p, right) * PX + wide / 2);
    const down = corners.map((p) => ground - dot(p, up) * PX);
    // where a pixel falls on the face, and how near: all of them go up evenly
    // from one pixel to the next
    const [tx, ty] = [-dot(n, right) / facing, -dot(n, up) / facing];
    const t0 = dot(n, o) / facing;
    const [ae, be] = [dot(A, eye), dot(B, eye)];
    const [sx, sy, s0] = [dot(A, right) + tx * ae, dot(A, up) + ty * ae, t0 * ae - dot(A, o)];
    const [kx, ky, k0] = [dot(B, right) + tx * be, dot(B, up) + ty * be, t0 * be - dot(B, o)];
    const [y1, x1] = [Math.min(SHEET - 1, Math.max(...down)), Math.min(wide - 1, Math.max(...across))];
    for (let y = Math.max(0, Math.floor(Math.min(...down))); y <= y1; y += 1) {
      const v = (ground - y - 0.5) / PX;
      for (let x = Math.max(0, Math.floor(Math.min(...across))); x <= x1; x += 1) {
        const u = (x + 0.5 - wide / 2) / PX;
        const s = s0 + sx * u + sy * v;
        const k = k0 + kx * u + ky * v;
        if (s < -1e-6 || k < -1e-6 || s > la || k > lb) continue;
        const t = t0 + tx * u + ty * v;
        const at = y * SHEET + x;
        if (t <= near[at]) continue;
        const c = paint(s, k, lit);
        if (!c) continue;
        ink[at] = c.charCodeAt(0);
        near[at] = t;
      }
    }
  }
  for (const { at: p, rows, mirror } of stands) {
    const w = rows[0].length;
    const x0 = Math.round(dot(p, right) * PX + wide / 2 - w / 2);
    const y0 = Math.round(ground - dot(p, up) * PX) - rows.length;
    const t0 = dot(p, eye);
    rows.forEach((row, j) => {
      const t = t0 + ((rows.length - j - 0.5) / PX / CE) * SE;
      for (let i = 0; i < w; i += 1) {
        const c = row.charCodeAt(mirror ? w - 1 - i : i);
        const [x, y] = [x0 + i, y0 + j];
        if (c === EMPTY || x < 0 || x >= wide || y < 0 || y >= SHEET || t <= near[y * SHEET + x]) continue;
        ink[y * SHEET + x] = c;
        near[y * SHEET + x] = t;
      }
    });
  }
  // an edge all round, and the last row there is
  let last = 0;
  bare.set(ink);
  into.fill(255);
  for (let y = 0; y < SHEET; y += 1) {
    for (let x = 0; x < wide; x += 1) {
      const at = y * SHEET + x;
      let c = bare[at];
      if (c === EMPTY) {
        const edge = (x > 0 && bare[at - 1] !== EMPTY) || (x < wide - 1 && bare[at + 1] !== EMPTY) ||
          (y > 0 && bare[at - SHEET] !== EMPTY) || (y < SHEET - 1 && bare[at + SHEET] !== EMPTY);
        if (!edge) continue;
        c = 48;
      }
      const ch = String.fromCharCode(c);
      into[at * 4 + 3] = inkAt(lights[ch] ?? ch) * 8 + 4;
      last = y;
    }
  }
  return { w: wide, h: last + 1, foot: last + 1 - ground };
}

/** is there anything of it at this pixel, counted from its top left */
export const onSheet = (data: Uint8Array, view: View, col: number, row: number): boolean =>
  col >= 0 && row >= 0 && col < view.w && row < view.h && data[(row * SHEET + col) * 4 + 3] !== 255;
