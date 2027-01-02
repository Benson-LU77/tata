/**
 * Made, not drawn: what you sit on and play, put together out of its real
 * parts, for standing next to. All of it in half pixels: thirty to a world unit.
 */
import type { Strip } from "./solid";
import { finer, shade } from "./fine";
import { THICK, railed, sawn } from "./thick";
import { SPRITES } from "./data";
import { type Grain, type P, TONE, half, lowered, noise, part, plank, shadow } from "./joinery";
import { MADE } from "./rides";

/** two cast ends, four planks to sit on and three to lean against */
export function benchBuilt(): Strip[] {
  const out: Strip[] = [shadow(-29, 29, -9, 13)];
  for (const x of [-21, 19]) {
    out.push(
      ...part(x, x + 2, 0, 11, 7, 9, "4"), ...part(x, x + 2, 0, 11, -5, -3, "4"),
      ...part(x - 1, x + 3, 0, 1.5, 6, 11, "3"), ...part(x - 1, x + 3, 0, 1.5, -7, -2, "3"),
      ...part(x, x + 2, 4, 5.5, -3, 7, "3"), ...part(x, x + 2, 9.5, 11, -5, 9, "4"),
      ...part(x, x + 2, 11, 28, -6, -4, "4", undefined, 3),
      // the arm, and its curl
      ...part(x, x + 2, 11, 17, 7, 9, "4"), ...part(x - 0.5, x + 2.5, 17, 19, -6, 10, "8"), ...part(x, x + 2, 15, 17, 9, 11, "8"),
    );
  }
  [-4, -0.5, 3, 6.5].forEach((z, i) => out.push(...part(-26, 26, 11, 13, z, z + 2.8, "5", plank(i + 1, [4]))));
  [15, 20, 25].forEach((y, i) => out.push(...part(-26, 26, y, y + 3.6, -4.2 - i * 0.9, -2.8 - i * 0.9, "5", plank(i + 6, [5]), 0.6)));
  return out;
}

const WHITES = [0, 2, 4, 5, 7, 9, 11];
/** which white key that is, so many semitones up from the lowest C */
const whiteOf = (semi: number) => Math.floor(semi / 12) * 7 + WHITES.indexOf(semi % 12);
const KEY_X = (n: number) => -29 + n * 3;
const NAME = ["###.###.###.###", ".#..#.#..#..#.#", ".#..###..#..###", ".#..#.#..#..#.#", ".#..#.#..#..#.#"];

/** a small grand. `down`: the key that is */
export function pianoBuilt(down: number | null, stool: boolean): Strip[] {
  const gloss: Grain = (side, i, j, w, h, base) => {
    if (side === "under") return "1";
    if (side === "top") return j < 1 || j >= h - 1 || i < 1 || i >= w - 1 ? "9" : "4";
    const shine = (i + j) % 26;
    if (j === h - 1) return "9";
    if (j === h - 2) return "3";
    if (j === 0) return "1";
    return shade(base, TONE[side] + (side === "front" || side === "left" ? (shine < 3 ? 2 : shine === 4 ? 1 : 0) : 0));
  };
  const low: Strip[] = [shadow(-36, 24, -24, 12)];
  const leg = (x: number, z: number) => low.push(
    ...part(x - 3, x + 3, 13, 17, z - 3, z + 3, "4"), ...part(x - 2, x + 2, 3, 13, z - 2, z + 2, "4"),
    ...part(x - 2.5, x + 2.5, 2, 4, z - 2.5, z + 2.5, "8"), ...part(x - 1, x + 1, 0, 2, z - 1, z + 1, "9"),
  );
  const out: Strip[] = [];
  leg(-28, 6); leg(16, 6); leg(-10, -15);
  // the case, its tail cut in at one side
  out.push(...part(-32, 20, 22, 34, -8, 4, "3", gloss), ...part(-32, 12, 22, 34, -15, -8, "3", gloss), ...part(-32, 2, 22, 34, -21, -15, "3", gloss));
  // what is inside it
  const strings: Grain = (side, i, j) => (side !== "top" ? "" : j === 3 || j === 4 ? "4" : i % 2 ? "9" : (i + j) % 7 === 0 ? "7" : "8");
  out.push(...part(-29, 17, 34, 34.4, -7, -1, "8", strings), ...part(-29, 9, 34, 34.4, -14, -7, "8", strings), ...part(-29, 0, 34, 34.4, -20, -14, "8", strings));
  // the lid, put up: cut to the same curve as the case, and polished
  const xs = Array.from({ length: 14 }, (_, i) => -32 + i * 4);
  const high = (x: number) => (x < -4 ? 27 : 27 - 15 * (1 - Math.sqrt(Math.max(0, 1 - ((x + 4) / 24) ** 2))));
  const board = (z: number, flip: boolean, ink: Strip["ink"]): Strip => {
    const posts = xs.map((x): [P, P] => [half([x, 34, z]), half([x, 34 + high(x), z - high(x) * 0.35])]);
    return { posts: flip ? posts.reverse() : posts, w: 52, h: 27, ink };
  };
  out.push(
    board(-8, false, (u, k) => {
      const [i, j] = [Math.floor(u * 52), Math.floor(k * 27)];
      if (i < 1 || i > 50 || j > 25) return "6";
      if (i < 2 || i > 49 || j > 24) return "3";
      const across = (i - j * 0.8 + 60) % 30;
      return j < 5 && i % 3 === 0 ? "8" : across < 4 ? "5" : across > 5 && across < 7 ? "8" : "4";
    }),
    board(-9.6, true, (u, k) => (k > 0.95 ? "6" : (Math.floor(u * 52) + Math.floor(k * 27)) % 23 < 3 ? "4" : "3")),
  );
  // the keyboard
  out.push(...part(-32, 20, 20, 23, 4, 13, "3", gloss), ...part(-32, -29, 23, 30, 4, 12.5, "3", gloss), ...part(17, 20, 23, 30, 4, 12.5, "3", gloss));
  out.push(...part(-29, 17, 23, 33, 3, 4.6, "2", (side, i, j) => {
    if (side !== "front") return "";
    const c = NAME[7 - j]?.[i - 15];
    return c === "#" ? "6" : j === 9 ? "8" : "1";
  }));
  const pressed = down === null ? -1 : whiteOf(down) + 2;
  for (let n = 0; n < 15; n += 1) {
    const low = n === pressed ? 1.4 : 0;
    out.push(...part(KEY_X(n) + 0.15, KEY_X(n) + 2.85, 23, 25.6 - low, 4.6, 12.4, "7", (side, i, _j, w) =>
      (low && side === "top" ? "5" : side === "top" ? (i === w - 1 ? "6" : "7") : side === "front" ? (low ? "5" : "6") : "4")));
    if ([0, 1, 3, 4, 5].includes(n % 7) && n < 14) out.push(...part(KEY_X(n) + 2, KEY_X(n) + 4, 25, 27, 4.6, 9.2, "1", (side) => (side === "top" ? "3" : side === "front" ? "2" : "1")));
  }
  // the music, open on its stand
  out.push(...part(-20, 8, 34, 36, -1, 2, "4"));
  const page = (left: boolean): Grain => (side, i, j, w, h) => {
    if (side !== "front") return side === "back" ? "4" : "8";
    if (i === (left ? w - 1 : 0)) return "5";
    const line = (h - 2 - j) % 5;
    if (j < 2 || j > h - 2 || i < 1 || i > w - 2) return "7";
    if (line === 2 && noise(i, j + (left ? 0 : 9)) > 0.45) return "2";
    return line === 1 || line === 3 ? "9" : "7";
  };
  out.push(...part(-18, -6.2, 36, 51, -0.4, 0.4, "7", page(true), 3), ...part(-5.8, 6, 36, 51, -0.4, 0.4, "7", page(false), 3));
  // the pedals
  low.push(...part(-10, -8, 5, 17, 1, 2.5, "4"), ...part(-4, -2, 5, 17, 1, 2.5, "4"), ...part(-11, -1, 3, 6, 0, 4, "4"));
  for (const x of [-10, -7, -4]) low.push(...part(x, x + 2, 1.5, 3, 4, 8, "9"));
  // a lamp to read it by
  out.push(...part(12, 17, 34, 35, -2, 3, "8"), ...part(14, 15, 35, 44, 0, 1, "9"), ...part(8, 16, 43, 46, -1, 2, "5", (side) => (side === "under" ? "7" : "")), ...part(9, 15, 42, 43, -0.5, 1.5, "7", () => "7"));
  if (stool) low.push(...stoolBuilt(34, 6));
  return [...low, ...lowered(out, 5)];
}

/** a padded seat, buttoned */
export function stoolBuilt(x = 0, z = 0): Strip[] {
  const out: Strip[] = [shadow(x - 13, x + 13, z - 8, z + 9)];
  for (const [i, j] of [[-10, -5], [8, -5], [-10, 3], [8, 3]]) out.push(...part(x + i, x + i + 2, 0, 9, z + j, z + j + 2, "4"));
  out.push(...part(x - 10, x + 10, 7.5, 9.5, z - 5, z + 5, "3"));
  out.push(...part(x - 11, x + 11, 9.5, 13, z - 6, z + 6, "5", (side, i, j, w, h) => {
    if (side === "top") return i % 5 === 2 && j % 4 === 2 ? "4" : (i + j) % 5 === 0 ? "9" : "6";
    if (side === "front" || side === "back") return j === h - 1 ? "6" : j === 0 ? "3" : i % 5 === 2 ? "4" : i === w - 1 ? "4" : "5";
    return "";
  }));
  return out;
}

/** has it a back to it, so that it stays as it was put in the street */
export const isBuilt = (name: string): boolean => Boolean(THICK[name.split("#")[0]] ?? MADE[name.split("#")[0]]) || name.startsWith("rail_") || name === "piano_stool";

/** anything with a back to it, by its name: put together if somebody has, and
 *  sawn out of its own drawing at twice the grain if not */
export function builtOf(name: string, rows: string[] | undefined): Strip[] | null {
  const [what, more = ""] = name.split("#");
  if (MADE[what]) return MADE[what](more);
  if (what.startsWith("rail_")) return railed(SPRITES.pet_rail_end, what === "rail_on");
  if (what === "bench" || what === "orn_bench") return benchBuilt();
  if (what === "orn_piano") return pianoBuilt(null, true);
  if (what === "orn_piano_open") return pianoBuilt(more ? Number(more) : null, false);
  if (what === "piano_stool") return stoolBuilt();
  const saw = THICK[what];
  if (!saw || !rows) return null;
  return sawn(finer(rows), (x, y) => saw(x >> 1, y >> 1).map(([a, b]) => [a * 2, b * 2]))
    .map((s) => ({ ...s, posts: s.posts.map(([a, b]) => [half(a), half(b)]) }));
}
