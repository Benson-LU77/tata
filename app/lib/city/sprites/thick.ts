/**
 * A drawing sawn out of a board: its own picture on the front and the back,
 * and an edge all the way round. For what is flat and has a shape to it, like
 * the arms of a signpost.
 */

import type { Strip } from "./solid";

type Cut = [back: number, front: number];
/** how far back and forward each part of a drawing goes, in drawn pixels from
 *  its middle: for the pixel in this column and row */
type Saw = (x: number, y: number) => Cut[];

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
