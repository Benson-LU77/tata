/**
 * What things down in the street are put together out of: boxes, rods, hoops
 * and planks, with the light on them. All of it in half pixels, thirty to a
 * world unit; what comes out is in drawn ones, like everything in the round.
 */
import { type Strip, bar, spun } from "./solid";
import { shade } from "./fine";
import type { SpunPaint } from "./turning";

export type P = [number, number, number];
export type Side = "front" | "back" | "left" | "right" | "top" | "under";
/** the ink `i` along and `j` up one side of a part */
export type Grain = (side: Side, i: number, j: number, w: number, h: number, base: string) => string | null;

export const TONE: Record<Side, number> = { top: 2, front: 0, back: -1, left: 0, right: -2, under: -4 };
export const half = (p: P): P => [p[0] / 2, p[1] / 2, p[2] / 2];
export const quad = (a: P, b: P, c: P, d: P, w: number, h: number, ink: (i: number, j: number) => string | null): Strip => {
  const [W, H] = [Math.max(1, Math.round(w)), Math.max(1, Math.round(h))];
  return { posts: [[half(a), half(d)], [half(b), half(c)]], w: W, h: H, ink: (s, k) => ink(Math.floor(s * W), Math.floor(k * H)) };
};
/** a part with six sides; `lean`: how far back its top stands from its foot */
export function part(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, base: string, grain?: Grain, lean = 0): Strip[] {
  const [w, h, d] = [x1 - x0, y1 - y0, z1 - z0];
  const paint = (side: Side, W: number, H: number) => {
    const [iw, ih] = [Math.max(1, Math.round(W)), Math.max(1, Math.round(H))];
    return (i: number, j: number) => {
      const own = grain?.(side, i, j, iw, ih, base);
      if (own !== undefined && own !== "") return own;
      let by = TONE[side];
      // light catches the upper edge, and the lower one is in shade
      if (side !== "top" && side !== "under" && ih > 2) by += j === ih - 1 ? 1 : j === 0 ? -2 : 0;
      return shade(base, by);
    };
  };
  const t = -lean;
  return [
    quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1 + t], [x0, y1, z1 + t], w, h, paint("front", w, h)),
    quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0 + t], [x1, y1, z0 + t], w, h, paint("back", w, h)),
    quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0 + t], [x1, y1, z1 + t], d, h, paint("right", d, h)),
    quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1 + t], [x0, y1, z0 + t], d, h, paint("left", d, h)),
    quad([x0, y1, z1 + t], [x1, y1, z1 + t], [x1, y1, z0 + t], [x0, y1, z0 + t], w, d, paint("top", w, d)),
    quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], w, d, paint("under", w, d)),
  ];
}
/** where it keeps the light off the paving: solid in the middle, woven at the rim */
export const shadow = (x0: number, x1: number, z0: number, z1: number): Strip =>
  quad([x0, 0.3, z1], [x1, 0.3, z1], [x1, 0.3, z0], [x0, 0.3, z0], x1 - x0, z1 - z0, (i, j) => {
    const rim = Math.min(i, j, x1 - x0 - 1 - i, z1 - z0 - 1 - j);
    return rim > 3 || (Math.floor(i / 2) + Math.floor(j / 2)) % 2 === 0 ? "0" : null;
  });
export const lowered = (strips: Strip[], by: number): Strip[] =>
  strips.map((s) => ({ ...s, posts: s.posts.map(([a, b]): [P, P] => [[a[0], a[1] - by / 2, a[2]], [b[0], b[1] - by / 2, b[2]]]) }));
export const noise = (a: number, b: number) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };

/** a plank: its grain runs along it, and a bolt at each end where it is held */
export const plank = (seed: number, bolts: number[]): Grain => (side, i, j, w, h, base) => {
  if (side === "left" || side === "right" || side === "under") return "";
  if ((side === "front" || side === "back") && bolts.some((b) => Math.abs(i - b) < 1 || Math.abs(i - (w - 1 - b)) < 1) && j === Math.floor(h / 2)) return "1";
  const run = noise(Math.floor((i + seed * 7 + j * 5) / 9), seed + j * 3);
  const by = TONE[side] + (run > 0.78 ? 1 : run < 0.24 ? -1 : 0) + (side !== "top" && j === h - 1 ? 1 : 0) + (side !== "top" && j === 0 ? -2 : 0);
  return shade(base, by);
};

/** a bar from one place to another */
export const rod = (a: P, b: P, ink: string | [top: string, side: string, under: string], t: number): Strip[] => bar(half(a), half(b), ink, t / 2);
export const moved = (strips: Strip[], to: (p: P) => P): Strip[] =>
  strips.map((s) => ({ ...s, posts: s.posts.map(([a, b]): [P, P] => [to(a), to(b)]) }));
/** by so many half pixels */
export const shifted = (strips: Strip[], x: number, y: number, z: number): Strip[] =>
  moved(strips, (p) => [p[0] + x / 2, p[1] + y / 2, p[2] + z / 2]);
/** something turned on a lathe that stands up, laid down: its foot to the back */
export const laidDown = (strips: Strip[]): Strip[] => moved(strips, ([x, y, z]) => [x, -z, y]);
/** something turned: how far out it is, all the way up. `n`: how many sides */
export const lathe = (profile: [number, number][], ink: string | SpunPaint, n?: number): Strip[] =>
  spun(profile.map(([r, z]): [number, number] => [r / 2, z / 2]), typeof ink === "string" ? () => ink : ink, undefined, n);
/** a ring that faces you: how far out, how thick, and how deep */
export const hoop = (r: number, t: number, d: number, edge: string | SpunPaint, face: string | SpunPaint = edge): Strip[] =>
  laidDown([
    ...lathe([[r, -d / 2], [r, d / 2]], edge), ...lathe([[r, d / 2], [r - t, d / 2]], face),
    ...lathe([[r - t, d / 2], [r - t, -d / 2]], edge), ...lathe([[r - t, -d / 2], [r, -d / 2]], face),
  ]);
/** and a round plate */
export const disc = (r: number, d: number, edge: string, face: string | SpunPaint): Strip[] =>
  laidDown([...lathe([[0.01, -d / 2], [r, -d / 2]], face), ...lathe([[r, -d / 2], [r, d / 2]], edge), ...lathe([[r, d / 2], [0.01, d / 2]], face)]);
/** a round bar along x, one thickness after another */
export const turnedAlong = (profile: [r: number, x: number][], paint: (x: number, up: number) => string): Strip[] =>
  moved(lathe(profile, (a, z) => paint(z * 2, Math.cos(a))), ([x, y, z]) => [y, z, x]);

/* ---------- drawn the way the towers are ---------- */

/** a texel to a drawn pixel, like a wall has, and not two */
export const coarse = (strips: Strip[]): Strip[] => strips.map((s) => ({ ...s, w: Math.max(1, Math.round(s.w / 2)), h: Math.max(1, Math.round(s.h / 2)) }));
/** lit like the towers are: above, in front, at the side. No line round it */
export const ledge = (front: string, turned: string, lit: string, low: string): Grain => (side, i, j, w, h) => {
  if (side === "top") return lit;
  if (side === "under") return "1";
  const face = side === "front" ? front : side === "back" ? low : turned;
  // the edge that catches the light, and the one under it, like a storey has
  if (w < h) return i < w / 2 || w < 4 ? face : shade(face, -2);
  return j >= h - 2 ? shade(face, 2) : j < 2 ? shade(face, -3) : face;
};
export const TOWN = ledge("5", "8", "6", "4");
export const DIM = ledge("8", "4", "9", "3");
/** a pole: one grain in the light and one in shade, with a joint now and then */
export const pole = (a: P, b: P, ink: [string, string], t: number): Strip[] => {
  const long = Math.round(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) / 2);
  return rod(a, b, "5", t).map((s, n) => ({
    // each side goes along it: across first, and then up
    ...s, w: Math.max(1, Math.round(t / 2)), h: long,
    ink: (u) => (n === 2 ? ink[1] : u < 0.5 ? ink[0] : shade(ink[0], -2)),
  }));
};
export const block = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, grain: Grain = TOWN): Strip[] => coarse(part(x0, x1, y0, y1, z0, z1, "5", grain));
export const POLE: [string, string] = ["9", "4"];
/** iron, painted dark */
export const IRON = ledge("4", "3", "8", "3");
