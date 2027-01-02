/**
 * The big things as they are, not as they look from the map. On the map each of
 * them is a drawing, made for one height to look from; stood behind your own
 * back that height is wrong, and a drawing of a roof leans over the street. So
 * down there they are put up in the round, out of the same paint: every side of
 * them is a strip with its own little picture on it, a texel to a drawn pixel.
 */

import { type NestArt, NEST_FACES } from "./nest";
import { type HouseState, HOUSE_FACES, LIGHTS } from "./cottage";
import { cinemaFaces } from "./cinema";
import { type Face, type Lit, type Paint, type V, CE, PX, box } from "./round";
import { TOWER, frontInk, railPaint, walkPaint, wallPaint } from "./aloft";
import { HULL, type SpunPaint, finAt, hullPaint, windowInk } from "./turning";
import { plain, toned } from "./fine";
import { TRAM_VIEWS, TRAM_WIRE, LANDMARKS_PX } from "./landmarks";
import { inkAt } from "./ink";

/** one side of something: a row of uprights with a picture stretched between
 *  them. From outside they run left to right, each from its foot to its top */
export type Strip = {
  posts: [V, V][];
  /** the picture, in texels, and its ink: how far along, and how far up */
  w: number;
  h: number;
  ink: (along: number, up: number) => string | null;
};

const size = (units: number) => Math.max(1, Math.round(units - 1e-6));
/** texels to a drawn pixel: you are right beside these */
const FINE = 2;
const len = (v: V) => Math.hypot(v[0], v[1], v[2]);
const add = (a: V, b: V): V => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const by = (a: V, k: number): V => [a[0] * k, a[1] * k, a[2] * k];
const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** a flat side, in world units */
function flat({ o, a, b, paint }: Face, lights: Record<string, string> = {}): Strip {
  const [la, lb] = [len(a), len(b)];
  const n = by(cross(a, b), 1 / (la * lb));
  const lit: Lit = Math.abs(n[0]) > 0.5 || (n[1] > 0.1 && n[2] < -0.1) ? 1 : 0;
  return {
    posts: [[o, add(o, b)], [add(o, a), add(add(o, a), b)]],
    w: size(la * PX * FINE), h: size(lb * CE * PX * FINE),
    ink: (s, k) => {
      const c = paint(s * la, k * lb, lit);
      return c && (lights[c] ?? c);
    },
  };
}

const ROUND = 40;
/** a profile spun about the middle, in drawn pixels, listed the way you would
 *  climb it from outside. `inner`: the inside of it, one dark ink */
export function spun(profile: [number, number][], paint: SpunPaint, inner?: string, /** how many sides */ n = ROUND): Strip[] {
  return profile.slice(1).map(([r1, z1], i) => {
    const [r0, z0] = profile[i];
    const at = (k: number, r: number, z: number): V => {
      const a = (k / n) * 2 * Math.PI;
      return [Math.sin(a) * r, z, Math.cos(a) * r];
    };
    const posts = Array.from({ length: n + 1 }, (_, k): [V, V] => [at(k, r0, z0), at(k, r1, z1)]);
    if (inner) return { posts: posts.reverse(), w: 1, h: 1, ink: () => inner };
    return {
      posts, w: size(2 * Math.PI * Math.max(r0, r1) * FINE), h: size(Math.hypot(r1 - r0, z1 - z0) * FINE),
      ink: (s, k) => {
        const a = s * 2 * Math.PI;
        const c = paint(a, z0 + (z1 - z0) * k, r0 + (r1 - r0) * k, Math.sin(a));
        return c === "." ? null : c;
      },
    };
  });
}

/** a bar from one place to another, `t` thick: paler on top */
export function bar(a: V, b: V, ink: string | [top: string, side: string, under: string], t = 1): Strip[] {
  const d: V = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const way = by(d, 1 / (len(d) || 1));
  const across = Math.abs(way[1]) > 0.99 ? ([1, 0, 0] as V) : by(cross(way, [0, 1, 0]), 1 / len(cross(way, [0, 1, 0])));
  const up = cross(across, way);
  const [p, q] = [by(across, t / 2), by(up, t / 2)];
  const corners = [add(p, q), add(by(p, -1), q), add(by(p, -1), by(q, -1)), add(p, by(q, -1))];
  const inks = typeof ink === "string" ? [ink, ink, ink, ink] : [ink[0], ink[1], ink[2], ink[1]];
  return corners.map((c, i) => {
    const e = corners[(i + 1) % 4];
    return { posts: [[add(a, e), add(b, e)], [add(a, c), add(b, c)]], w: 1, h: 1, ink: () => inks[i] };
  });
}
/* ---------- each of them ---------- */

/** as coarse as you are, and as dark as the towers beside it */
const ofTown = (strips: Strip[], px: number, by: number, keep?: string) => toned(plain(strips, px), by, keep);

/** the underside of its roof, which from the map nobody ever saw: out past the walls you look up into it */
const EAVES: Face[] = HOUSE_FACES.filter(({ b }) => b[1] !== 0 && b[2] !== 0).map(({ o, a, b }) => ({
  o: add(o, a), a: by(a, -1), b, paint: (_s, k) => (k % 0.33 < 0.082 ? "3" : "4"),
}));
export const houseSolid = (state: HouseState) => ofTown([...HOUSE_FACES, ...EAVES].map((f) => flat(f, LIGHTS[state])), PX, -1);
export const nestSolid = (art: NestArt) => NEST_FACES[art].map((f) => flat(f));
export const cinemaSolid = (frame: number) => cinemaFaces(frame).map((f) => flat(f));

/* the tram: its side, its end and its roof cut out of the drawings there are,
   and folded up into a box */
const [SIDE, END] = [LANDMARKS_PX[TRAM_VIEWS.side.name], LANDMARKS_PX[TRAM_VIEWS.end.name]];
/** `open`: how many rows at its foot you look in under */
const sheet = (rows: string[], la: number, lb: number, open = 0): Paint => (s, k) => {
  const y = Math.min(rows.length - 1, Math.floor((1 - k / lb) * rows.length));
  if (y >= rows.length - open) return null;
  const c = rows[y][Math.min(rows[0].length - 1, Math.floor((s / la) * rows[0].length))];
  // its corners are filled in and the line round it is gone: two sides of it meet there
  return c === "." || c === "0" ? "3" : c;
};
const TRAM_L = SIDE[0].length / PX;
const TRAM_D = END[0].length / PX;
const BARE_FLANK = SIDE.slice(21);
const TRAM_H = BARE_FLANK.length / (CE * PX);
/** lit inside, where its doors slide apart: a pole, a seat, the step */
const INSIDE = ["777777", "666666", "969969", "969969", "969969", "969969", "965569", "945549", "945549", "944449", "333333", "555555", "444444"];
const FLANK = (BARE_FLANK.map((row, y) => (y < 3 || y > 15 ? row : [8, 28, 48].reduce((r, x) => r.slice(0, x) + INSIDE[y - 3] + r.slice(x + 6), row))));
/** the roof without what stands up out of it */
const LID = (Array.from({ length: 13 }, (_, y) => SIDE[8 + y].split("").map((ch, x) => (x > 30 && x < 40 ? SIDE[8 + y][30] : ch)).join("")));
const NOSE = (END.slice(END.length - BARE_FLANK.length));
/** how high the rails are */
const RAILS = 0.08;
const tram: Strip[] = (() => {
  const [l, d, y] = [TRAM_L / 2, TRAM_D / 2, RAILS];
  const top = y + TRAM_H;
  const skirt = 0.2; // the wheels are set in under it
  const side = sheet(FLANK, TRAM_L, TRAM_H, 3);
  const end = sheet(NOSE, TRAM_D, TRAM_H, 1);
  const faces: Face[] = [
    { o: [-l, y, d], a: [TRAM_L, 0, 0], b: [0, TRAM_H, 0], paint: side },
    { o: [l, y, -d], a: [-TRAM_L, 0, 0], b: [0, TRAM_H, 0], paint: side },
    { o: [l, y, d], a: [0, 0, -TRAM_D], b: [0, TRAM_H, 0], paint: end },
    { o: [-l, y, -d], a: [0, 0, TRAM_D], b: [0, TRAM_H, 0], paint: end },
    { o: [-l, top, d], a: [TRAM_L, 0, 0], b: [0, 0, -TRAM_D], paint: sheet(LID, TRAM_L, TRAM_D) },
    { o: [-l, y + skirt, -d], a: [TRAM_L, 0, 0], b: [0, 0, TRAM_D], paint: () => "1" },
    // what stands on the roof
    ...[-1.35, 1.25].flatMap((x) => box(x - 0.45, top, -0.3, 0.9, 0.16, 0.6, () => "8", () => "9")),
  ];
  // an arm up to the wire
  const arm: [V, V][] = [
    [[0.45, top, 0], [0, (top + TRAM_WIRE) / 2, 0]],
    [[0, (top + TRAM_WIRE) / 2, 0], [0.32, TRAM_WIRE - 0.02, 0]],
    [[0.32, TRAM_WIRE - 0.02, -0.4], [0.32, TRAM_WIRE - 0.02, 0.4]],
  ];
  return ofTown([...faces.map((f) => flat(f)), ...arm.flatMap(([a, b]) => bar(a, b, "6", 1.4 / PX))], PX, -1);
})();
export const tramSolid = () => tram;
/** its roof, in drawn pixels up */
export const TRAM_TOP = (RAILS + TRAM_H) * PX;

/* from here on in drawn pixels */

/** `skew`: how far its fins are round from the side its window is on */
export function rocketSolid(skew: number): Strip[] {
  const fins = [0, 1, 2, 3].flatMap((k): Strip[] => {
    const a = (k * Math.PI) / 2 + skew;
    const [s, c] = [Math.sin(a), Math.cos(a)];
    const dark = s > 0.1;
    const rs = Array.from({ length: 10 }, (_, i) => 8 + i);
    const face = (w: number, flip: boolean): Strip => {
      const posts = rs.map((r): [V, V] => {
        const [low, top] = finAt(r);
        const at = (z: number): V => [s * r + c * w, z, c * r - s * w];
        return [at(low), at(top)];
      });
      return {
        posts: flip ? posts.reverse() : posts, w: 9, h: 16,
        ink: (u, k2) => ((flip ? 1 - u : u) > 0.9 || k2 > 0.93 ? (dark ? "9" : "6") : dark ? "4" : Math.abs(s) < 0.1 ? "8" : "5"),
      };
    };
    const [low, top] = finAt(17);
    const edge = (w: number, z: number): V => [s * 17 + c * w, z, c * 17 - s * w];
    return [
      face(-1.2, false), face(1.2, true),
      { posts: [[edge(-1.2, low), edge(-1.2, top)], [edge(1.2, low), edge(1.2, top)]], w: 1, h: 1, ink: () => (dark ? "9" : "6") },
    ];
  });
  // the window is let into the hull
  const skin: SpunPaint = (a, z, r, side) =>
    (Math.cos(a) > 0 ? windowInk(Math.floor(side * 9 + 0.5), Math.floor(z - 35 + 0.5)) : null) ?? hullPaint(a, z, r, side);
  return [...spun([[0, 3], ...HULL], skin), ...fins];
}

/** the tower beside the rocket; its arms let go when it leaves */
export function gantrySolid(holding: boolean): Strip[] {
  const [W, TALL] = [4, 54];
  const corners: [number, number][] = [[-W, -W], [W, -W], [W, W], [-W, W]];
  const reach = (holding ? 13 : 7) - 4;
  return [
    ...corners.flatMap(([x, z], i) => {
      const [x2, z2] = corners[(i + 1) % 4];
      return [
        ...bar([x, 0, z], [x, TALL, z], "5", 1.5),
        ...Array.from({ length: TALL / 9 }, (_, k) => k * 9).flatMap((y) => [
          ...bar([x, y + 9, z], [x2, y + 9, z2], "6"),
          ...bar([x, y, z], [x2, y + 9, z2], "8"),
        ]),
      ];
    }),
    ...bar([0, 20, 0], [0, 27, 0], "9", 4),
    ...bar([0, TALL, 0], [0, TALL + 5, 0], "5"),
    ...bar([0, TALL + 5, 0], [0, TALL + 7, 0], "7", 2),
    ...[27, 45].flatMap((y) => [-1.4, 1.4].flatMap((z) => [
      ...bar([W, y, z], [W + reach, y, z], "5"),
      ...bar([W, y + 3, z], [W + reach, y + 3, z], "6"),
      ...Array.from({ length: Math.ceil(reach / 3) }, (_, k) => k * 3).flatMap((e) => bar([W + e, y, z], [W + e + 1.5, y + 3, z], "8")),
    ])),
  ];
}

/** the observatory up to its balcony: what is on top of it turns, and is in
 *  rides.ts */
export function towerSolid(): Strip[] {
  const { DRUM, WALK, RAIL } = TOWER;
  const wall: SpunPaint = (a, z, r, side) =>
    (Math.cos(a) > 0 ? frontInk(Math.floor(side * DRUM + 0.5), Math.floor(z)) : null) ?? wallPaint(a, z, r, side);
  return ofTown([
    ...spun([[DRUM + 1.5, 0], [DRUM + 1.5, 2], [DRUM, 2], [DRUM, WALK]], wall),
    ...spun([[DRUM, WALK - 2.4], [DRUM + 4, WALK - 2.4]], walkPaint, undefined).map((s) => ({ ...s, ink: () => "3" })),
    ...spun([[DRUM + 4, WALK - 2.4], [DRUM + 4, WALK], [10, WALK]], walkPaint),
    ...spun([[DRUM + 3.5, WALK], [DRUM + 3.5, RAIL]], (a, z, _r, side) => railPaint(a, z, side)),
    ...spun([[DRUM + 3.5, WALK], [DRUM + 3.5, RAIL]], walkPaint, "4"),
  ], 1, -1, "");
}

/* ---------- put up, and painted ---------- */

/** the picture all the strips of one thing share */
export const WIDE = 512;
/** where each strip's picture is on it, and how tall that makes it */
export function laid(strips: Strip[]): { at: [x: number, y: number][]; tall: number } {
  let [x, y, shelf] = [0, 0, 0];
  const order = strips.map((s, i) => i).sort((a, b) => strips[b].h - strips[a].h);
  const at: [number, number][] = new Array(strips.length);
  for (const i of order) {
    const { w, h } = strips[i];
    if (w > WIDE) throw new Error(`a strip of ${w} on a sheet of ${WIDE}`);
    if (x + w > WIDE) [x, y, shelf] = [0, y + shelf, 0];
    at[i] = [x, y];
    x += w;
    shelf = Math.max(shelf, h);
  }
  return { at, tall: y + shelf };
}
/** nothing there; the sprite shader's own word for it */
export const BARE = 255;
/** the paint: an ink to a texel, in the city's own code */
export function painted(strips: Strip[]): { data: Uint8Array; tall: number } {
  const { at, tall } = laid(strips);
  const data = new Uint8Array(WIDE * tall).fill(BARE);
  strips.forEach(({ w, h, ink }, i) => {
    const [x0, y0] = at[i];
    for (let y = 0; y < h; y += 1) {
      for (let x = 0; x < w; x += 1) {
        const c = ink((x + 0.5) / w, (y + 0.5) / h);
        if (c !== null) data[(y0 + y) * WIDE + x0 + x] = inkAt(c) * 8 + 4;
      }
    }
  });
  return { data, tall };
}
/** the shape: corners, where each is on the picture, and the triangles */
export function shaped(strips: Strip[]): { position: Float32Array; uv: Float32Array; index: number[] } {
  const { at, tall } = laid(strips);
  const count = strips.reduce((n, s) => n + s.posts.length * 2, 0);
  const position = new Float32Array(count * 3);
  const uv = new Float32Array(count * 2);
  const index: number[] = [];
  let v = 0;
  strips.forEach(({ posts, w, h }, i) => {
    const [x0, y0] = at[i];
    posts.forEach((post, n) => {
      post.forEach((p, top) => {
        position.set(p, v * 3);
        // a hair inside its own picture, or an edge shows its neighbour's
        const across = 0.01 + (n / (posts.length - 1)) * (w - 0.02);
        uv.set([(x0 + across) / WIDE, (y0 + 0.01 + top * (h - 0.02)) / tall], v * 2);
        if (top === 1 && n > 0) index.push(v - 3, v - 1, v, v - 3, v, v - 2);
        v += 1;
      });
    });
  });
  return { position, uv, index };
}
