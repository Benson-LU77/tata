/**
 * Twice as fine, for standing next to. From the map a drawn pixel is a pixel;
 * beside you in the street it is three of them, and every outline a cable. So
 * down there each drawing is gone over again at half the pixel.
 *
 * Anybody with a face keeps every pixel of it, and only the line round them
 * gets thinner: a cat with its corners cut is another cat. Things have their
 * corners cut too.
 */

import type { SpriteAtlas } from "./atlas";
import { inkAt } from "./ink";
import type { Strip } from "./solid";
import type { V } from "./round";

/** nothing there */
const BARE = 255;
/** the greys from dark to light, and the ambers, by their place in ALL_INK */
const GREYS = [0, 1, 2, 3, 4, 8, 5, 9, 6, 7];
const RAMP = [...GREYS, ...GREYS.map((i) => i + 10)];
const STEP = RAMP.reduce<number[]>((at, ink, i) => { at[ink] = i; return at; }, []);
/** some steps lighter or darker on its own ramp, and never the outline */
const shadeAt = (ink: number, by: number): number => {
  const base = ink >= 10 ? 10 : 0;
  return RAMP[base + Math.max(1, Math.min(9, STEP[ink] - base + by))];
};
const LETTERS = "0123456789abcdefghij";
export const shade = (ch: string, by: number): string => LETTERS[shadeAt(inkAt(ch), by)];

const isLine = (c: number) => c === 0 || c === 10;

/** corners go to the two that agree, and the inner half of an outline to the
 *  colour beside it */
function softer(src: Uint8Array, w: number, h: number): Uint8Array {
  const [W, H] = [w * 2, h * 2];
  const g = new Uint8Array(W * H);
  const at = (x: number, y: number) => (x < 0 || y < 0 || x >= w || y >= h ? BARE : src[y * w + x]);
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const c = src[y * w + x];
      const [u, l, r, d] = [at(x, y - 1), at(x - 1, y), at(x + 1, y), at(x, y + 1)];
      const cut = u !== d && l !== r;
      const i = 2 * y * W + 2 * x;
      g[i] = cut && l === u ? l : c;
      g[i + 1] = cut && u === r ? r : c;
      g[i + W] = cut && l === d ? l : c;
      g[i + W + 1] = cut && d === r ? r : c;
    }
  }
  const on = (x: number, y: number) => (x < 0 || y < 0 || x >= W || y >= H ? BARE : g[y * W + x]);
  for (let y = 0; y < H; y += 1) {
    for (let x = 0; x < W; x += 1) {
      if (!isLine(g[y * W + x])) continue;
      // lit from above: the edge up there keeps its colour, the one below is in shade
      for (let k = 0; k < 4; k += 1) {
        const [dx, dy] = [k === 1 ? 1 : k === 2 ? -1 : 0, k === 0 ? 1 : k === 3 ? -1 : 0];
        const near = on(x + dx, y + dy);
        if (near === BARE || isLine(near) || !isLine(on(x - dx, y - dy))) continue;
        g[y * W + x] = shadeAt(near, dy === 1 ? 0 : dx === 1 ? -1 : -2);
        break;
      }
    }
  }
  return g;
}

/** the same drawing, and the outer half of the line round it let go; not under
 *  the feet, where it is the shadow they stand on */
function thinner(src: Uint8Array, w: number, h: number): Uint8Array {
  const [W, H] = [w * 2, h * 2];
  const g = new Uint8Array(W * H);
  for (let y = 0; y < H; y += 1) for (let x = 0; x < W; x += 1) g[y * W + x] = src[(y >> 1) * w + (x >> 1)];
  const out = g.slice();
  const bare = (x: number, y: number) => x < 0 || y < 0 || x >= W || y >= H || g[y * W + x] === BARE;
  for (let y = 0; y < H - 2; y += 1) {
    for (let x = 0; x < W; x += 1) {
      if (!isLine(g[y * W + x])) continue;
      if (bare(x - 1, y) || bare(x + 1, y) || bare(x, y - 1) || bare(x, y + 1) || bare(x - 1, y - 1) || bare(x + 1, y - 1) || bare(x - 1, y + 1) || bare(x + 1, y + 1)) out[y * W + x] = BARE;
    }
  }
  return out;
}

/** you, your cat, everyone in the street, and the signs over their heads */
const KEPT = /^(you|hero|ride|npc\d+|crowd|pet|cat|dog|arrow|emote)_/;
export const keepsItsFace = (name: string): boolean => KEPT.test(name);

/** a drawing at twice the grain */
export function finer(rows: string[], keep = false): string[] {
  const [w, h] = [rows[0].length, rows.length];
  const src = new Uint8Array(w * h);
  rows.forEach((r, y) => { for (let x = 0; x < w; x += 1) src[y * w + x] = r[x] === "." ? BARE : inkAt(r[x]); });
  const g = (keep ? thinner : softer)(src, w, h);
  return Array.from({ length: h * 2 }, (_, y) => Array.from({ length: w * 2 }, (_x, x) => {
    const c = g[y * w * 2 + x];
    return c === BARE ? "." : LETTERS[c];
  }).join(""));
}

/** the whole sheet of them, each at twice where it was: a byte to a pixel, in
 *  the same code as the sheet it is made from */
export function finerSheet({ size, tall, data, frames }: SpriteAtlas): Uint8Array {
  const out = new Uint8Array(size * tall * 4).fill(BARE);
  for (const [name, f] of Object.entries(frames)) {
    const src = new Uint8Array(f.w * f.h);
    for (let y = 0; y < f.h; y += 1) {
      for (let x = 0; x < f.w; x += 1) {
        const a = data[((f.y + y) * size + f.x + x) * 4 + 3];
        src[y * f.w + x] = a === 255 ? BARE : a >> 3;
      }
    }
    const g = (keepsItsFace(name) ? thinner : softer)(src, f.w, f.h);
    for (let y = 0; y < f.h * 2; y += 1) {
      for (let x = 0; x < f.w * 2; x += 1) {
        const c = g[y * f.w * 2 + x];
        if (c !== BARE) out[(f.y * 2 + y) * size * 2 + f.x * 2 + x] = c * 8 + 4;
      }
    }
  }
  return out;
}

const far = (a: V, b: V) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
/** something in the round, whatever it was cut out of: no finer than you are.
 *  `px`: how many drawn pixels there are to one of its units */
export const plain = (strips: Strip[], px = 1): Strip[] => strips.map((s) => {
  const run = (k: 0 | 1) => s.posts.slice(1).reduce((n, p, i) => n + far(p[k], s.posts[i][k]), 0);
  const [w, h] = [Math.max(run(0), run(1)) * px, Math.max(...s.posts.map(([a, b]) => far(a, b))) * px];
  return { ...s, w: Math.min(s.w, Math.max(1, Math.round(w))), h: Math.min(s.h, Math.max(1, Math.round(h))) };
});
/** so many steps darker. Amber stays as it is, and so does `keep`: dark enough */
export const toned = (strips: Strip[], by: number, keep = "1234"): Strip[] =>
  strips.map((s) => ({ ...s, ink: (u, k) => { const c = s.ink(u, k); return c !== null && /[0-9]/.test(c) && !keep.includes(c) ? shade(c, by) : c; } }));
