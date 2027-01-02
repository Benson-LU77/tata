/**
 * Made, not drawn: what you sit on and play, put together out of its real
 * parts, for standing next to. All of it in half pixels: thirty to a world unit.
 */
import type { Strip } from "./solid";
import { finer, plain, shade } from "./fine";
import { THICK, railed, sawn } from "./thick";
import { SPRITES } from "./data";
import { DIM, type Grain, IRON, type P, block, coarse, half, lowered, noise, part, shadow } from "./joinery";
import { MADE } from "./rides";

/** one board of a seat or a back: light along the edge of it, now and then a darker stretch */
const board = (seed: number): Grain => (side, i, j, _w, h) => {
  const worn = noise(Math.floor(i / 12), seed) < 0.22 ? -1 : 0;
  if (side === "top") return shade("9", worn);
  if (side === "under") return "1";
  const face = side === "front" ? "5" : side === "back" ? "4" : "8";
  return j >= h - 2 && h > 2 ? shade(face, 1 + worn) : shade(face, worn);
};
/** two cast ends, three boards to sit on and three to lean against */
export function benchBuilt(): Strip[] {
  const out: Strip[] = [shadow(-29, 29, -9, 13)];
  for (const x of [-21, 19]) {
    out.push(
      ...block(x, x + 2, 0, 11, 7, 9, IRON), ...block(x, x + 2, 0, 11, -5, -3, IRON),
      ...block(x - 1, x + 3, 0, 2, 5, 11, IRON), ...block(x - 1, x + 3, 0, 2, -7, -1, IRON),
      ...block(x, x + 2, 9, 11, -5, 9, IRON), ...coarse(part(x, x + 2, 11, 28, -6, -4, "4", IRON, 3)),
      ...block(x, x + 2, 11, 17, 7, 9, IRON), ...block(x - 0.5, x + 2.5, 17, 19, -6, 10, DIM),
    );
  }
  [-5, 0, 5].forEach((z, i) => out.push(...block(-26, 26, 11, 13, z, z + 4, board(i + 1))));
  [15, 20, 25].forEach((y, i) => out.push(...coarse(part(-26, 26, y, y + 4, -4.2 - i * 0.9, -2.8 - i * 0.9, "5", board(i + 6), 0.6))));
  return out;
}

const WHITES = [0, 2, 4, 5, 7, 9, 11];
/** which white key that is, so many semitones up from the lowest C */
const whiteOf = (semi: number) => Math.floor(semi / 12) * 7 + WHITES.indexOf(semi % 12);
const KEY_X = (n: number) => -29 + n * 3;


/** a small grand. `down`: the key that is */
export function pianoBuilt(down: number | null, stool: boolean): Strip[] {
  // black, and it shows by its edges
  const gloss: Grain = (side, i, j, w, h) => {
    if (side === "under") return "1";
    if (side === "top") return j < 2 || j >= h - 2 || i < 2 || i >= w - 2 ? "5" : "4";
    return j >= h - 2 ? "8" : j < 2 ? "1" : side === "front" ? "3" : "2";
  };
  const low: Strip[] = [shadow(-36, 24, -24, 12)];
  const leg = (x: number, z: number) => low.push(...block(x - 3, x + 3, 12, 17, z - 3, z + 3, IRON), ...block(x - 2, x + 2, 2, 12, z - 2, z + 2, IRON), ...block(x - 3, x + 3, 0, 2, z - 3, z + 3, DIM));
  const out: Strip[] = [];
  leg(-28, 6); leg(16, 6); leg(-10, -15);
  // the case, its tail cut in at one side
  out.push(...part(-32, 20, 22, 34, -8, 4, "3", gloss), ...part(-32, 12, 22, 34, -15, -8, "3", gloss), ...part(-32, 2, 22, 34, -21, -15, "3", gloss));
  // what is inside it
  const strings: Grain = (side, i) => (side !== "top" ? "3" : Math.floor(i / 2) % 3 ? "5" : "4");
  out.push(...part(-29, 17, 34, 34.4, -7, -1, "8", strings), ...part(-29, 9, 34, 34.4, -14, -7, "8", strings), ...part(-29, 0, 34, 34.4, -20, -14, "8", strings));
  // the lid, put up: cut to the same curve as the case, and polished
  const xs = Array.from({ length: 14 }, (_, i) => -32 + i * 4);
  const high = (x: number) => (x < -4 ? 27 : 27 - 15 * (1 - Math.sqrt(Math.max(0, 1 - ((x + 4) / 24) ** 2))));
  const leaf = (z: number, flip: boolean, ink: Strip["ink"]): Strip => {
    const posts = xs.map((x): [P, P] => [half([x, 34, z]), half([x, 34 + high(x), z - high(x) * 0.35])]);
    return { posts: flip ? posts.reverse() : posts, w: 52, h: 27, ink };
  };
  out.push(
    leaf(-8, false, (u, k) => {
      const [i, j] = [Math.floor(u * 52), Math.floor(k * 27)];
      if (i < 2 || i > 49 || j > 24) return "9";
      const across = (i - j * 0.8 + 60) % 60;
      return across > 8 && across < 16 ? "8" : "4";
    }),
    leaf(-9.6, true, (u, k) => (k > 0.92 || u < 0.04 || u > 0.96 ? "8" : "3")),
  );
  // the keyboard
  out.push(...part(-32, 20, 20, 23, 4, 13, "3", gloss), ...part(-32, -29, 23, 30, 4, 12.5, "3", gloss), ...part(17, 20, 23, 30, 4, 12.5, "3", gloss));
  out.push(...part(-29, 17, 23, 33, 3, 4.6, "2", (side, _i, j) => (side !== "front" ? "3" : j > 7 ? "8" : "2")));
  const pressed = down === null ? -1 : whiteOf(down) + 2;
  for (let n = 0; n < 15; n += 1) {
    const low = n === pressed ? 1.4 : 0;
    // one and then the other, a shade apart, so that you can count them
    out.push(...block(KEY_X(n), KEY_X(n) + 3, 23, 25.6 - low, 4.6, 12.4, (side) => (side === "top" ? (low ? "5" : n % 2 ? "6" : "7") : side === "front" ? (low ? "8" : n % 2 ? "5" : "9") : "4")));
    if ([0, 1, 3, 4, 5].includes(n % 7) && n < 14) out.push(...part(KEY_X(n) + 2, KEY_X(n) + 4, 25, 27, 4.6, 9.2, "1", (side) => (side === "top" ? "3" : side === "front" ? "2" : "1")));
  }
  // the music, open on its stand
  out.push(...part(-20, 8, 34, 36, -1, 2, "4"));
  const page: Grain = (side, i, j, w, h) => {
    if (side !== "front") return side === "back" ? "4" : "9";
    return i > 1 && i < w - 2 && j > 1 && j < h - 3 && Math.floor(j / 2) % 2 ? "9" : "6";
  };
  out.push(...part(-18, -6.2, 36, 51, -0.4, 0.4, "7", page, 3), ...part(-5.8, 6, 36, 51, -0.4, 0.4, "7", page, 3));
  // the pedals
  low.push(...block(-7, -5, 5, 17, 1, 3, IRON), ...block(-11, -1, 3, 6, 0, 4, IRON));
  for (const x of [-10, -7, -4]) low.push(...block(x, x + 2, 1.5, 3, 4, 8, DIM));
  // a lamp to read it by
  out.push(...block(12, 18, 34, 35, -2, 4, IRON), ...block(14, 16, 35, 43, 0, 2, DIM), ...block(8, 18, 43, 47, -2, 4, (side) => (side === "under" ? "7" : side === "top" ? "9" : side === "front" ? "5" : "8")), ...block(10, 16, 41.5, 43, 0, 2, () => "7"));
  if (stool) low.push(...stoolBuilt(34, 6));
  return plain([...low, ...lowered(out, 5)]);
}

/** a padded seat, buttoned */
export function stoolBuilt(x = 0, z = 0): Strip[] {
  const out: Strip[] = [shadow(x - 13, x + 13, z - 8, z + 9)];
  for (const [i, j] of [[-10, -5], [8, -5], [-10, 3], [8, 3]]) out.push(...block(x + i, x + i + 2, 0, 9, z + j, z + j + 2, IRON));
  out.push(...block(x - 11, x + 11, 8, 13, z - 6, z + 6, (side, i, j, w, h) => {
    if (side === "top") return i < 2 || i >= w - 2 || j < 2 || j >= h - 2 ? "5" : "9";
    return side === "under" ? "1" : j < 2 ? "3" : side === "front" ? "5" : side === "back" ? "4" : "8";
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
