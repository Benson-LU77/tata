/**
 * Round things, and things that turn: a merry-go-round and a rocket on its pad.
 * Worked out in the round and set down a pixel at a time, in the same inks and
 * from the same height as everything drawn by hand.
 */

import type { Perch } from "./landmarks";
import { inkOf, put, text } from "./toys";

/** world units to a drawn pixel; TEXEL, which lives where these are gathered */
const PX = 1 / 15;
/** sine of the camera's elevation: how much of the ground's depth shows */
const TILT = Math.sin(0.62);

/** a sheet to work on. x to the right, `near` towards the camera, z up, all in
 *  drawn pixels from the middle of the thing, on the ground */
export class Sheet {
  readonly ink: string[][];
  private readonly depth: Float32Array;
  constructor(readonly w: number, readonly h: number, readonly ground: number) {
    this.ink = Array.from({ length: h }, () => new Array<string>(w).fill("."));
    this.depth = new Float32Array(w * h).fill(-Infinity);
  }
  put(x: number, near: number, z: number, ink: string) {
    const col = Math.floor(x + this.w / 2);
    const row = Math.floor(this.ground - (z - near * TILT));
    if (col < 0 || row < 0 || col >= this.w || row >= this.h || ink === ".") return;
    const d = near + z * TILT;
    if (d < this.depth[row * this.w + col]) return;
    this.depth[row * this.w + col] = d;
    this.ink[row][col] = ink;
  }
  /** a profile spun about the middle: radius and height, point by point */
  turn(profile: [number, number][], paint: (angle: number, z: number, r: number, side: number) => string) {
    for (let i = 1; i < profile.length; i += 1) {
      const [r0, z0] = profile[i - 1];
      const [r1, z1] = profile[i];
      const steps = Math.max(1, Math.ceil(Math.hypot(r1 - r0, z1 - z0) / 0.3));
      for (let s = 0; s <= steps; s += 1) {
        const r = r0 + ((r1 - r0) * s) / steps;
        const z = z0 + ((z1 - z0) * s) / steps;
        const around = Math.max(1, Math.ceil((r * 2 * Math.PI) / 0.3));
        for (let a = 0; a < around; a += 1) {
          const angle = (a / around) * 2 * Math.PI; // 0 faces the camera
          this.put(Math.sin(angle) * r, Math.cos(angle) * r, z, paint(angle, z, r, Math.sin(angle)));
        }
      }
    }
  }
  rod(a: [number, number, number], b: [number, number, number], ink: string) {
    const n = Math.max(1, Math.ceil(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) / 0.4));
    for (let k = 0; k <= n; k += 1) {
      const at = (i: 0 | 1 | 2) => a[i] + ((b[i] - a[i]) * k) / n;
      this.put(at(0), at(1), at(2), ink);
    }
  }
  /** a small drawing stood upright on a spot */
  stamp(rows: string[], x: number, near: number, z: number, flip = false) {
    const w = rows[0].length;
    rows.forEach((row, y) => {
      for (let c = 0; c < w; c += 1) {
        this.put(Math.floor(x - w / 2) + c + 0.5, near, z + rows.length - 1 - y + 0.5, row[flip ? w - 1 - c : c]);
      }
    });
  }
  rows(): string[] {
    return outlined(this.ink).map((r) => r.join(""));
  }
}

const outlined = (g: string[][]): string[][] =>
  g.map((row, y) =>
    row.map((ch, x) =>
      ch === "." && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => !".0".includes(g[y + dy]?.[x + dx] ?? "."))
        ? "0"
        : ch,
    ),
  );
/** the same, for a stamp: a pixel of room all round first */
const framed = (rows: string[]): string[] => {
  const w = rows[0].length + 2;
  return outlined(["", ...rows, ""].map((r) => [...`.${r.padEnd(w - 2, ".")}.`])).map((r) => r.join(""));
};

/** drops empty rows off the bottom and says how far the last one lies below
 *  the middle; empty columns come off both sides alike */
export function trimmed(rows: string[], ground: number): { rows: string[]; foot: number } {
  let r = rows;
  while (/^\.*$/.test(r[r.length - 1])) r = r.slice(0, -1);
  const foot = r.length - ground;
  while (/^\.*$/.test(r[0])) r = r.slice(1);
  while (r.every((x) => x.startsWith(".") && x.endsWith("."))) r = r.map((x) => x.slice(1, -1));
  return { rows: r, foot };
}

/* ---------- the merry-go-round ---------- */

const HORSE_SIDE = framed([
  "..............7.....",
  ".............477....",
  "............47777...",
  "............4777777.",
  "............47770777",
  "...........47777.677",
  "...........4777..66.",
  "6..........4777.....",
  "77.777733377777.....",
  "7767777333777777....",
  "7.77777222777777....",
  "7.77777777777776....",
  "6.6777777777776.....",
  "..677.666..6777.....",
  "..67..67....6.67....",
  "..6...6......6.7....",
  "..4...4......4..4...",
]);
const HORSE_SLANT = framed([
  "...........7....",
  "..........47....",
  "..........777...",
  "..........77777.",
  "..........770777",
  ".........477.677",
  ".........477.66.",
  "6........477....",
  "77.777337777....",
  "776777337777....",
  "7.7777227777....",
  "7.7777777777....",
  "6.6777777776....",
  "..67.666.677....",
  "..67.67....6....",
  "..6..6....6.....",
  "..4..4....4.4...",
]);
const HORSE_FRONT = framed([
  "...7...7...",
  "...77.77...",
  "...47774...",
  "...77777...",
  "...07770...",
  "...77777...",
  "....777....",
  "....676....",
  "...77777...",
  "..7777777..",
  "..7777777..",
  "..7777777..",
  "..6777776..",
  "..67...76..",
  "..67...76..",
  "..6.....6..",
  "..4.....4..",
]);
const HORSE_BACK = framed([
  "....7.7....",
  "....747....",
  "....747....",
  "....747....",
  "....747....",
  "....747....",
  "...77477...",
  "..7733377..",
  "..7333337..",
  "..7777777..",
  "..7774777..",
  "..7774777..",
  "..6774776..",
  "..67.4.76..",
  "..67.4.76..",
  "..6.....6..",
  "..4.....4..",
]);

/** big enough to sit on, so there are only four */
const HORSES = 4;
const RING = 18.5;
const DISC = 26;
const ROOF = 25;
/** how high the tent hangs: clear of a tall hat on the nearest horse */
const EAVES = 47;
/** drawings to one horse's worth of turn: after that the next horse is there */
export const CAROUSEL_STEPS = 18;
/** seconds to a full turn */
const TURN = 18;
const DECK = 4;
/** the row of its sheet that stands on the ground */
const GROUND = 86;

/** how far round it is */
export const carouselTurn = (t: number) => ((t / TURN) % 1) * 2 * Math.PI;
/** up and down, once from each horse's place to the next */
const bob = (angle: number) => Math.round(1.5 + 1.5 * Math.sin(angle * HORSES));
/** which of the eight drawings: 0 going right on the near side, 2 away from
 *  us, 4 left on the far side, 6 towards us */
const heading = (angle: number) => ((Math.round(angle / (Math.PI / 4)) % 8) + 8) % 8;

type Drawn = { rows: string[]; foot: number };
/** how a spun thing is painted: round it, up it, out from its middle; `side`
 *  is -1 on our left and 1 on our right */
export type SpunPaint = (angle: number, z: number, r: number, side: number) => string;
/** the merry-go-round in numbers, and its paint at `step`: one set of them for
 *  the drawings here and for the thing itself (solid.ts) */
export const RIDE = { HORSES, RING, DISC, ROOF, EAVES, DECK };
export const rideAngle = (step: number) => (step / CAROUSEL_STEPS) * ((2 * Math.PI) / HORSES);
export const ridePaint = (step: number) => {
  const turn = rideAngle(step);
  const wedge = (angle: number, n: number) => Math.floor((((angle - turn) / (2 * Math.PI) + 2) % 1) * n);
  // the deck, boards running out from the middle, lights round its edge
  const deck: SpunPaint = (a, z, r, side) => {
    if (z >= DECK - 0.01) return r > DISC - 1.4 ? "6" : wedge(a, 36) % 3 === 0 ? "8" : "5";
    if (z < 1) return "3";
    return z < 2.6 && z > 1.2 && wedge(a, 24) % 2 === step % 2 ? "7" : side > 0.5 ? "4" : "8";
  };
  // the drum in the middle: mirrors between dark ribs
  const drum: SpunPaint = (a, z, _r, side) => {
    const k = wedge(a, 48) % 8;
    if (k === 0) return "3";
    if (z < 7 || z > EAVES - 4) return side > 0.4 ? "4" : "5";
    return k > 1 && k < 7 && z > 9 && z < EAVES - 6 ? (Math.floor(z + k) % 9 < 3 ? "7" : side > 0.3 ? "9" : "6") : "4";
  };
  // a striped tent, a scalloped hem, bulbs along it. `far`: its other slope
  const tent = (a: number, r: number, side: number, far: boolean): string => {
    const w = wedge(a, 12);
    const pale = w % 2 === 0;
    const seam = Math.abs((((a - turn) / (2 * Math.PI)) * 12 + 24) % 1) * r < 0.5;
    if (r > ROOF - 1.2) return "6";
    if (seam || far) return pale ? "9" : "4";
    return pale ? (side > 0.45 ? "6" : "7") : side > 0.45 ? "4" : "8";
  };
  const hem: SpunPaint = (a, z, _r, side) => {
    const k = (((a - turn) / (2 * Math.PI)) * 24 + 48) % 1;
    const drop = EAVES - 1.6 - 2.4 * Math.sin(k * Math.PI);
    if (z < drop) return ".";
    if (z > EAVES - 0.8) return wedge(a, 24) % 2 === step % 2 ? "7" : "8";
    return wedge(a, 24) % 2 ? (side > 0.5 ? "9" : "6") : side > 0.5 ? "3" : "4";
  };
  return { deck, drum, tent, hem };
};
/** a horse that goes this way round, seen from here, and the sheet it is on */
export const HORSE_ART: Record<string, string[]> = { horse_side: HORSE_SIDE, horse_slant: HORSE_SLANT, horse_back: HORSE_BACK, horse_front: HORSE_FRONT };
export const horseSeen = (angle: number): [name: string, flip: boolean] =>
  (
    [
      ["horse_side", false], ["horse_slant", false], ["horse_back", false], ["horse_slant", true],
      ["horse_side", true], ["horse_slant", true], ["horse_front", false], ["horse_slant", false],
    ] as [string, boolean][]
  )[heading(angle)];
export const horseUp = (angle: number) => DECK + 2 + bob(angle);

function carousel(step: number): { base: Drawn; roof: Drawn } {
  const turn = rideAngle(step);
  const paint = ridePaint(step);
  const s = new Sheet(72, 110, GROUND);
  s.turn([[DISC, 0], [DISC, DECK], [0, DECK]], paint.deck);
  s.turn([[6, DECK], [6, EAVES + 1]], paint.drum);
  for (let i = 0; i < HORSES; i += 1) {
    const a = turn + (i / HORSES) * 2 * Math.PI;
    const x = Math.sin(a) * RING;
    const near = Math.cos(a) * RING;
    s.rod([x, near - 0.6, DECK], [x, near - 0.6, EAVES + 1], "6");
    // going round to the right as we see the near side
    const [art, flip] = horseSeen(a);
    s.stamp(HORSE_ART[art], x, near, horseUp(a), flip);
  }
  // the roof: a sheet of its own, laid over whoever is riding
  const top = new Sheet(72, 110, GROUND);
  top.turn([[1, EAVES + 19], [6, EAVES + 13], [ROOF, EAVES + 1]], (a, _z, r, side) => paint.tent(a, r, side, Math.cos(a) < -0.2));
  top.turn([[ROOF, EAVES + 1], [ROOF, EAVES - 4]], (a, z, r, side) => (Math.cos(a) < 0 ? "." : paint.hem(a, z, r, side)));
  top.turn([[0, EAVES + 22], [2, EAVES + 20.5], [0, EAVES + 18.5]], () => "7");
  top.rod([0, 0, EAVES + 20], [0, 0, EAVES + 29], "6");
  const wave = step % 4 < 2 ? 0 : 1;
  PENNANT.forEach((r, y) => {
    [...r].forEach((ch, x) => top.put(1.5 + x, 1, EAVES + 28.5 - y - (x > 2 ? wave : 0), ch));
  });
  return { base: trimmed(s.rows(), GROUND), roof: trimmed(top.rows(), GROUND) };
}
export const PENNANT = ["77777.", "776677", "777766", "..7777"];

/** where a rider sits: which horse is nearest us now, and where that one has
 *  got to since. Across, towards us, and up to the shoes, in drawn pixels */
export const nearestHorse = (t: number, /** or nearest this way round from us */ at = 0) =>
  ((Math.round((at - carouselTurn(t)) / ((2 * Math.PI) / HORSES)) % HORSES) + HORSES) % HORSES;
export function saddle(t: number, horse: number): { across: number; near: number; up: number; angle: number } {
  // from one drawing to the next, like the horse
  const step = Math.floor((carouselTurn(t) / (2 * Math.PI)) * HORSES * CAROUSEL_STEPS);
  const angle = ((step / CAROUSEL_STEPS + horse) / HORSES) * 2 * Math.PI;
  return {
    across: Math.sin(angle) * RING,
    near: Math.cos(angle) * RING,
    up: DECK + 2 + bob(angle) + 4,
    angle: angle % (2 * Math.PI),
  };
}
/** you on it, turned the way it goes. Round the far side you are `behind` the
 *  drawing: the drum, the poles and the near horses pass in front of you */
export function riderSeen(t: number, horse: number, /** seen from round here */ by = 0): { name: string; mirror: 0 | 1; behind: boolean } {
  const h = heading(saddle(t, horse).angle + by);
  const far = h > 2 && h < 6;
  return { name: `hero_horse_${h === 2 ? "N" : h === 6 ? "S" : "E"}`, mirror: far ? 1 : 0, behind: far };
}
/** you in the saddle, cut from your own frames: a leg down its side, or one on
 *  either side, and its head in front of you when it comes this way */
export function riderPoses(you: Record<string, string[]>): Record<string, string[]> {
  const side = you.you_E_i;
  const L = inkOf(side[20]);
  const S = inkOf(side[22]);
  const seated = (dir: "E" | "N" | "S", room = 0) =>
    [...you[`you_${dir}_i`].slice(0, 19), ...Array<string>(4).fill(".".repeat(side[0].length))].map((r) => [...r, ...".".repeat(room)]);
  // sat back a little, so there is a neck to see
  const E = seated("E", 4);
  put(E, [`0${L}${L}0`, `0${L}${L}0`, `0${L}${L}0`, `.0${S}${S}0`, ".0000"], 5, 18);
  const legs = [`0${L}0.......0${L}0`, `0${L}0.......0${L}0`, `0${S}0.......0${S}0`, "000.......000"];
  const N = seated("N");
  put(N, legs, 1, 18);
  const front = seated("S");
  put(front, legs, 1, 18);
  put(front, [".07...70.", ".077.770.", ".0677760.", ".0777770.", ".0077700.", ".0777770.", "..07770..", "..06760.."], 3, 15);
  return { hero_horse_E: text(E), hero_horse_N: text(N), hero_horse_S: text(front) };
}
export const carouselStep = (t: number) =>
  Math.floor((carouselTurn(t) / (2 * Math.PI)) * HORSES * CAROUSEL_STEPS) % CAROUSEL_STEPS;
export const ROOF_FRAMES = Array.from({ length: CAROUSEL_STEPS }, (_, i) => `carousel_roof_${i}`);
export const CAROUSEL_FRAMES = Array.from({ length: CAROUSEL_STEPS }, (_, i) => `carousel_${i}`);

/* ---------- the rocket ---------- */

/** its outline, from the engine up */
export const HULL: [number, number][] = [[4, 3], [6, 7], [8.5, 9], [9, 20], [9, 40], [8.4, 45], [7, 50], [4.6, 55], [2, 59], [0.4, 61]];
export const hullPaint: SpunPaint = (a, z, _r, side) => {
  const lit = side < -0.55 ? "6" : side < 0.35 ? "7" : side < 0.72 ? "9" : "5";
  if (z < 9) return side < 0 ? "4" : "3";
  if (z < 11) return "8";
  if (z > 55) return side < 0.1 ? "9" : "8"; // the nose cone's cap
  if (z > 45.2) return side < -0.3 ? "9" : side < 0.4 ? "5" : "8";
  if (z > 44 || (z > 21 && z < 22)) return side < 0.4 ? "5" : "4"; // rings
  if (z > 22 && z < 25) return Math.floor(((a + 10) / (2 * Math.PI)) * 16) % 2 ? lit : "3"; // checks
  if (z < 21 && Math.abs(Math.sin(a * 4)) < 0.09) return side < 0.4 ? "9" : "8"; // plates
  return lit;
};
/** the window, so far from its middle */
export const windowInk = (x: number, y: number): string | null => {
  const d = Math.hypot(x, y);
  return d >= 4.2 ? null : d > 2.9 ? (x + y < 0 ? "5" : "8") : x < 0 && y > 0 ? "9" : d < 1 ? "2" : "3";
};
/** a fin, `r` out from the middle: how low and how high it goes there */
export const finAt = (r: number): [number, number] => [Math.max(0, 6 - (r - 8) * 0.9), 22 - (r - 8) * 1.25];
const flame = (fire: number, put: (x: number, z: number, ink: string) => void) => {
  const long = [19, 23, 17][fire];
  for (let z = 0; z < long; z += 0.4) {
    const p = z / long;
    const wide = (p < 0.25 ? 4 + p * 8 : 6 * (1 - p) ** 0.7) + (Math.floor(z + fire * 2) % 3 === 0 ? 0.8 : 0);
    for (let x = -wide; x <= wide; x += 0.4) {
      const q = Math.abs(x) / Math.max(0.5, wide);
      put(x, 3 - z, q + p * 0.7 < 0.75 ? "7" : q + p * 0.7 < 1.05 ? "6" : "9");
    }
  }
};
/** the flame alone, its top row at the engine */
const flameRows = (fire: number): string[] => {
  const s = new Sheet(20, 30, 4);
  flame(fire, (x, z, ink) => s.put(x, 0, z, ink));
  return trimmed(s.rows(), 4).rows;
};

/** `fins`: square on to us, or on the diagonal. `fire`: which flame, if any */
function rocket(diagonal: boolean, fire: number): { rows: string[]; foot: number } {
  const s = new Sheet(44, 100, 70);
  s.turn(HULL, hullPaint);
  // the window, always round our side
  for (let y = -4; y <= 4; y += 1) for (let x = -4; x <= 4; x += 1) s.put(x + 0.5, 9.6, 35 + y, windowInk(x, y) ?? ".");
  for (let k = 0; k < 4; k += 1) {
    const a = (k + (diagonal ? 0.5 : 0)) * (Math.PI / 2);
    for (let r = 8; r <= 17; r += 0.3) {
      const [low, top] = finAt(r);
      for (let z = low; z <= top; z += 0.3) {
        const edge = r > 16 || top - z < 1;
        const dark = Math.sin(a) > 0.1;
        const ink = edge ? (dark ? "9" : "6") : dark ? "4" : Math.abs(Math.sin(a)) < 0.1 ? "8" : "5";
        // a fin has a thickness: end on, it is a blade and not a wire
        for (const w of [-1.4, -0.5, 0.5, 1.4]) {
          s.put(Math.sin(a) * r + Math.cos(a) * w, Math.cos(a) * r - Math.sin(a) * w, z, w > 1 && !dark ? "4" : ink);
        }
      }
    }
  }
  if (fire >= 0) flame(fire, (x, z, ink) => s.put(x, -2, z, ink));
  return trimmed(s.rows(), 70);
}

/** the tower beside it: a lattice with two arms, seen from `yaw`. Its middle is
 *  GANTRY_OFF west of the rocket's */
export const GANTRY_OFF = 1.5;
function gantry(eighth: number, holding: boolean): { rows: string[]; foot: number } {
  const s = new Sheet(60, 100, 70);
  const yaw = (eighth * Math.PI) / 4;
  // from the tower's own east, south and up to across, near and up
  const at = (e: number, so: number, z: number): [number, number, number] => [
    e * Math.cos(yaw) - so * Math.sin(yaw), e * Math.sin(yaw) + so * Math.cos(yaw), z,
  ];
  const W = 4;
  const TALL = 54;
  const corners: [number, number][] = [[-W, -W], [W, -W], [W, W], [-W, W]];
  corners.forEach(([e, so], i) => {
    const [e2, so2] = corners[(i + 1) % 4];
    const face = at(e, so, 0)[1] + at(e2, so2, 0)[1] > 0;
    for (const d of [0, 0.7]) s.rod(at(e + d, so, 0), at(e + d, so, TALL), d ? "4" : "5");
    for (let z = 0; z < TALL; z += 9) {
      s.rod(at(e, so, z + 9), at(e2, so2, z + 9), face ? "6" : "4");
      if (face) s.rod(at(e, so, z), at(e2, so2, z + 9), "8");
      else s.rod(at(e, so, z), at(e2, so2, z + 9), "3");
    }
  });
  // the lift goes up the middle; a lamp on top
  for (let z = 20; z < 27; z += 0.4) for (let e = -2; e <= 2; e += 0.4) s.put(e, 0, z, z > 25.5 ? "6" : "9");
  s.rod(at(0, 0, TALL), at(0, 0, TALL + 5), "5");
  s.put(0, 0, TALL + 6, "7");
  for (const z of [27, 45]) {
    const reach = holding ? 13 : 7;
    for (const so of [-1.4, 1.4]) {
      s.rod(at(W, so, z), at(W + reach - 4, so, z), "5");
      s.rod(at(W, so, z + 3), at(W + reach - 4, so, z + 3), "6");
      for (let e = 0; e < reach - 4; e += 3) s.rod(at(W + e, so, z), at(W + e + 1.5, so, z + 3), "8");
    }
  }
  return trimmed(s.rows(), 70);
}

/** steam round the pad, `step` of STEAM */
export const STEAM = 8;
function steam(step: number): string[] {
  const g = Array.from({ length: 30 }, () => new Array<string>(76).fill("."));
  const p = step / (STEAM - 1);
  for (let i = 0; i < 14; i += 1) {
    const side = i % 2 ? 1 : -1;
    const out = (0.25 + ((i * 7) % 10) / 13) * (6 + 28 * Math.sqrt(p));
    const cx = 38 + side * out;
    const r = (3 + ((i * 5) % 4)) * (0.5 + p * 0.8);
    const cy = 28 - r * 0.8 - ((i * 3) % 5) * p * 2.2;
    for (let y = 0; y < 30; y += 1) {
      for (let x = 0; x < 76; x += 1) {
        const dx = x + 0.5 - cx;
        const dy = y + 0.5 - cy;
        if (Math.hypot(dx, dy * 1.1) > r) continue;
        // thinning to a checker, then to nothing
        const thin = (p - 0.45) * 1.9;
        if (thin > 0 && ((x * 2 + y * 3 + (x & y & 1)) % 4) / 4 < thin) continue;
        const lit = dx + dy * 1.6;
        g[y][x] = lit < -r * 0.5 ? "7" : lit < r * 0.5 ? "6" : lit < r ? "9" : "5";
      }
    }
  }
  return g.map((r) => r.join(""));
}
export const STEAM_FRAMES = Array.from({ length: STEAM }, (_, i) => `steam_${i}`);

/* ---------- the flight ---------- */

const IGNITE = 3.5;
const CLIMB = 9;
const AWAY = 3;
const LAND = 9;
/** on the ground again, this long after setting off; the rest is steam */
export const TOUCHDOWN = IGNITE + CLIMB + AWAY + LAND;
export const FLIGHT = TOUCHDOWN + 3;
const EVERY = 300;
const FIRST = 75;
const TOP = 80;

/** when the flight now under way began: the one somebody asked for, or the one
 *  on the timetable. The timetable gives way to a guest */
export function flightFrom(t: number, asked: number | null): number | null {
  if (asked !== null && t >= asked && t < asked + FLIGHT) return asked;
  const due = Math.floor((t - FIRST) / EVERY) * EVERY + FIRST;
  if (t < FIRST || t >= due + FLIGHT) return null;
  return asked !== null && due < asked + FLIGHT && due > asked - FLIGHT ? null : due;
}

/** where it is: `up` in world units, whether it burns, what the steam is doing.
 *  `gone` while it is out of sight */
export function rocketAt(t: number, asked: number | null): { up: number; fire: boolean; steam: number; gone: boolean } {
  const from = flightFrom(t, asked);
  if (from === null) return { up: 0, fire: false, steam: -1, gone: false };
  const s = t - from;
  const puff = (age: number, span: number) => (age < 0 || age >= span ? -1 : Math.floor((age / span) * STEAM));
  if (s < IGNITE) return { up: 0, fire: s > 1.2, steam: puff(s, IGNITE * 2.2), gone: false };
  const c = s - IGNITE;
  if (c < CLIMB) return { up: TOP * (c / CLIMB) ** 2.4, fire: true, steam: puff(s, IGNITE * 2.2), gone: false };
  if (c < CLIMB + AWAY) return { up: TOP, fire: true, steam: -1, gone: true };
  const l = c - CLIMB - AWAY;
  if (l < LAND) return { up: TOP * (1 - l / LAND) ** 2.4, fire: true, steam: puff(l - LAND + 2, 5), gone: false };
  return { up: 0, fire: false, steam: puff(l - LAND + 2, 5), gone: false };
}

/* ---------- all of it, drawn once ---------- */

const horseRide = CAROUSEL_FRAMES.map((_, i) => carousel(i));
const ships = [false, true].flatMap((d) => [-1, 0, 1, 2].map((f) => ({ name: `rocket_${d ? "x" : "t"}_${f < 0 ? "i" : f}`, ...rocket(d, f) })));
const towers = Array.from({ length: 8 }, (_, e) => [true, false].map((h) => ({ name: `gantry_${e}_${h ? "h" : "o"}`, ...gantry(e, h) }))).flat();
const feet: Record<string, number> = Object.fromEntries([...ships, ...towers].map((s) => [s.name, s.foot]));

/** `lift`: this many drawn pixels of air under its last row */
export type Seen = { name: string; mirror: number; foot: number; lift?: number };
const eighthOf = (yaw: number) => ((Math.round(yaw / (Math.PI / 4)) % 8) + 8) % 8;
export const carouselSeen = (t: number): Seen => {
  const n = carouselStep(t);
  return { name: CAROUSEL_FRAMES[n], mirror: 0, foot: horseRide[n].base.foot };
};
export const roofSeen = (t: number): Seen => {
  const n = carouselStep(t);
  const { base, roof } = horseRide[n];
  return { name: ROOF_FRAMES[n], mirror: 0, foot: base.foot, lift: base.foot - roof.foot };
};
export function rocketSeen(yaw: number, t: number, asked: number | null): Seen {
  const fire = rocketAt(t, asked).fire ? String(Math.floor(t * 11) % 3) : "i";
  const name = `rocket_${eighthOf(yaw) % 2 ? "x" : "t"}_${fire}`;
  return { name, mirror: 0, foot: feet[name] };
}
export function gantrySeen(yaw: number, t: number, asked: number | null): Seen {
  const name = `gantry_${eighthOf(yaw)}_${flightFrom(t, asked) === null ? "h" : "o"}`;
  return { name, mirror: 0, foot: feet[name] };
}

/** a rider's place, as the camera at `yaw` finds it */
export function horseBack(yaw: number, t: number, horse: number): Perch {
  const s = saddle(t, horse);
  const across = s.across * PX;
  const near = s.near * PX;
  return { x: across * Math.cos(yaw) + near * Math.sin(yaw), z: near * Math.cos(yaw) - across * Math.sin(yaw), up: s.up };
}
/** the rocket's window, which is always round our side */
export const porthole = (yaw: number): Perch => ({ x: Math.sin(yaw) * 9.6 * PX, z: Math.cos(yaw) * 9.6 * PX, up: 30.2 });
/** two whole turns: the ride ends where it began */
export const RIDE_SECONDS = TURN * 2;

export const TURNING_PX: Record<string, string[]> = {
  ...HORSE_ART,
  ...Object.fromEntries([0, 1, 2].map((f) => [`rocket_flame_${f}`, flameRows(f)])),
  pennant_0: PENNANT, pennant_1: PENNANT.map((r, y) => r.slice(0, 3) + (PENNANT[y - 1]?.slice(3) ?? "...")),
  ...Object.fromEntries(CAROUSEL_FRAMES.map((n, i) => [n, horseRide[i].base.rows])),
  ...Object.fromEntries(ROOF_FRAMES.map((n, i) => [n, horseRide[i].roof.rows])),
  ...Object.fromEntries([...ships, ...towers].map((s) => [s.name, s.rows])),
  ...Object.fromEntries(STEAM_FRAMES.map((n, i) => [n, steam(i)])),
};
