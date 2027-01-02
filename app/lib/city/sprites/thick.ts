/**
 * Street furniture with a front to it. On the map a bench is a drawing that
 * always faces you, and nobody minds, for the map only turns by eighths. Down
 * in the street you turn as you walk, and a bench that turns with you leaves
 * the pavement it stands along. So there each of these stays as it was put,
 * and has a back to it: its own drawing, sawn out of something this thick.
 * What is round (a tree, a lamp, a well) has no front, and is left a drawing.
 */

import { RAIL_STEP } from "../yard";
import type { Strip } from "./solid";

type Cut = [back: number, front: number];
/** how far back and forward each part of a drawing goes, in drawn pixels from
 *  its middle: for the pixel in this column and row */
type Saw = (x: number, y: number) => Cut[];

const even = (half: number): Saw => () => [[-half, half]];
const below = (row: number, upper: Saw, lower: Saw): Saw => (x, y) => (y < row ? upper : lower)(x, y);
const rightOf = (col: number, left: Saw, right: Saw): Saw => (x, y) => (x < col ? left : right)(x, y);
const pair = (half: number, thick: number): Saw => () => [[-half, thick - half], [half - thick, half]];

const swing = below(4, even(1), rightOf(8, pair(5, 1), rightOf(26, even(1), pair(5, 1))));
const piano = rightOf(26, below(3, even(1), below(14, () => [[-5, 2]], () => [[-5, 6]])), () => [[2, 7]]);

export const THICK: Record<string, Saw> = {
  bench: even(3),
  // a back to lean on, the seat, and legs under it
  orn_bench: below(9, () => [[-4, -2]], below(13, even(4), pair(4, 2))),
  orn_flowerbed: below(12, pair(3, 1), even(5)),
  orn_bicycle: even(1),
  orn_foodcart: below(6, even(9), below(19, even(7), pair(7, 2))),
  orn_swing: swing,
  // with you on it, its seat is out
  ...Object.fromEntries(Array.from({ length: 15 }, (_, i) => [`orn_swing_${i}`, swing])),
  orn_slide: rightOf(13, even(5), even(3)),
  orn_tent: rightOf(31, even(9), even(1)),
  // the keys stick out, and the stool stands before them
  orn_piano: piano,
  orn_piano_open: piano, // and the stool pulled up: that is drawn
  orn_busstop: rightOf(14, even(1), even(3)),
  orn_signpost: below(27, even(1), even(3)),
  orn_milkbox: below(7, even(1.5), even(5)),
  orn_newsbox: below(21, even(5), pair(5, 2)),
  orn_phonebooth: even(8),
  orn_vending: even(6),
  orn_bookbox: below(22, even(5), even(2)),
  orn_streetclock: even(2.5),
  orn_weathervane: below(17, even(0.5), even(4)),
  orn_gramophone: below(19, even(4), even(8)),
  orn_telescope: below(15, even(2), even(3)),
  orn_waterpump: below(24, even(2.5), even(5)),
  orn_pigeonperch: below(6, even(1), below(13, even(7), below(18, even(1), below(23, even(6), even(2))))),
  pet_sign: even(1),
  ferris_a: even(2), ferris_b: even(2), ferris_c: even(2), ferris_d: even(2),
};

/** the greys from dark to light, and one a step or two darker */
const STEPS = "0123485967";
const darker = (ch: string, by: number) => STEPS[Math.max(1, STEPS.indexOf(ch) - by)];

/** the strips of it, in drawn pixels: middle of its foot at the origin */
export function sawn(rows: string[], saw: Saw): Strip[] {
  const [w, h] = [rows[0].length, rows.length];
  // every pixel belongs to one slab for each of its cuts
  const slabs = new Map<string, { cut: Cut; has: Uint8Array }>();
  rows.forEach((row, y) => [...row].forEach((ch, x) => {
    if (ch === ".") return;
    for (const cut of saw(x, y)) {
      const key = cut.join();
      let slab = slabs.get(key);
      if (!slab) slabs.set(key, (slab = { cut, has: new Uint8Array(w * h) }));
      slab.has[y * w + x] = 1;
    }
  }));
  /** round the edge a drawing is all outline: the colour is a little way in */
  const within = (x: number, y: number, dx: number, dy: number): string => {
    for (let k = 0; k < 4; k += 1) {
      const ch = rows[y + dy * k]?.[x + dx * k];
      if (ch && ch !== "." && ch !== "0") return ch;
    }
    return "2";
  };
  const out: Strip[] = [];
  for (const { cut: [z0, z1], has } of slabs.values()) {
    const on = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && has[y * w + x] === 1;
    const X = (x: number) => x - w / 2;
    const Y = (y: number) => h - y;
    const pixel = (s: number, k: number): [number, number] => [Math.floor(s * w), h - 1 - Math.floor(k * h)];
    const face = (z: number, flip: boolean): Strip => ({
      posts: flip ? [[[X(w), 0, z], [X(w), h, z]], [[X(0), 0, z], [X(0), h, z]]] : [[[X(0), 0, z], [X(0), h, z]], [[X(w), 0, z], [X(w), h, z]]],
      w, h,
      ink: (s, k) => {
        const [x, y] = pixel(flip ? 1 - s : s, k);
        return on(x, y) ? rows[y][x] : null;
      },
    });
    out.push(face(z1, false), face(z0, true));
    // its edges, a run of pixels at a time
    for (let y = 0; y < h; y += 1) {
      for (const up of [true, false]) {
        for (let x = 0; x < w; x += 1) {
          const edge = (i: number) => on(i, y) && !on(i, y + (up ? -1 : 1));
          if (!edge(x)) continue;
          const from = x;
          while (edge(x + 1)) x += 1;
          const [a, b, n] = [X(from), X(x + 1), x + 1 - from];
          const at = up ? Y(y) : Y(y + 1);
          out.push({
            posts: up ? [[[a, at, z1], [a, at, z0]], [[b, at, z1], [b, at, z0]]] : [[[a, at, z0], [a, at, z1]], [[b, at, z0], [b, at, z1]]],
            w: n, h: 1,
            ink: (s) => (up ? within(from + Math.floor(s * n), y, 0, 1) : "1"),
          });
        }
      }
    }
    for (let x = 0; x < w; x += 1) {
      for (const right of [true, false]) {
        for (let y = 0; y < h; y += 1) {
          const edge = (j: number) => on(x, j) && !on(x + (right ? 1 : -1), j);
          if (!edge(y)) continue;
          const from = y;
          while (edge(y + 1)) y += 1;
          const n = y + 1 - from;
          const [low, top, at] = [Y(y + 1), Y(from), right ? X(x + 1) : X(x)];
          const [near, far] = right ? [z1, z0] : [z0, z1];
          out.push({
            posts: [[[at, low, near], [at, top, near]], [[at, low, far], [at, top, far]]],
            w: 1, h: n,
            ink: (_s, k) => darker(within(x, from + n - 1 - Math.floor(k * n), right ? -1 : 1, 0), right ? 2 : 1),
          });
        }
      }
    }
  }
  return out;
}

/** a post of your cat's fence, and the two rails to the next one along x */
export function railed(post: string[], on: boolean): Strip[] {
  const long = Math.round(RAIL_STEP * 15);
  const strips = sawn(post, even(1.5));
  if (!on) return strips;
  const bar = Array<string>(long).fill("9").join("");
  const under = Array<string>(long).fill("8").join("");
  const gap = ".".repeat(long);
  const rails = sawn([bar, under, gap, gap, bar, under, gap, gap, gap], even(0.5));
  return [...strips, ...rails.map((s): Strip => ({ ...s, posts: s.posts.map(([a, b]) => [[a[0] + long / 2, a[1], a[2]], [b[0] + long / 2, b[1], b[2]]]) }))];
}
