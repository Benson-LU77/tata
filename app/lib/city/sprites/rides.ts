/**
 * The things you can get on, as they are to stand next to, in parts that move:
 * the seat of a swing on its chains, the wheels of a bicycle, the cabins of the
 * big wheel. What each part is made of is in MADE, in half pixels; where the
 * parts are just now is a list of pieces, in drawn ones.
 */

import type { Strip } from "./solid";
import { plain, shade, toned } from "./fine";
import { DIM, type Grain, IRON, POLE, type P, block, coarse, disc, hoop, noise, ledge, part, pole, quad, rod, shadow, shifted, turnedAlong } from "./joinery";
import { HORSE_ART, RIDE, carouselTurn, ridePaint } from "./turning";
import { TOWER, domeProfile } from "./aloft";
import { TRAM_RUN, TRAM_STAND } from "./landmarks";
import { spun } from "./solid";

/** a part, where it is, how it is turned (about x, y and z), and how far it is
 *  drawn out along itself */
export type Piece = { name: string; at: P; turn?: P; long?: number };

const TAU = Math.PI * 2;
/** the place between two states that take their time */
const ease = (p: number) => { const k = Math.min(1, Math.max(0, p)); return k * k * (3 - 2 * k); };

/* ---------- the swings ---------- */

export const SWING = { top: 29, long: 20.5, apart: 7.5 };
/** as coarse as you are: one drawn pixel to a grain */
const swingFrame = (): Strip[] => [
  ...[-1, 1].flatMap((i) => [
    ...[-1, 1].flatMap((k) => [...pole([33 * i, 1, 17 * k], [30 * i, 57, 2 * k], POLE, 4.4), ...block(33 * i - 3.4, 33 * i + 3.4, 0, 3, 17 * k - 3.4, 17 * k + 3.4, DIM)]),
    // a tie between its two legs, and the iron that holds the beam
    ...pole([32 * i, 20, -12], [32 * i, 20, 12], ["5", "3"], 3),
    ...block(30 * i - 4, 30 * i + 4, 54, 62, -4.4, 4.4, DIM),
    shadow(15 * i - 12, 15 * i + 12, -7, 7),
  ]),
  // the beam: the light along the top of it, and a hook for every chain
  ...block(-36, 36, 56, 61, -3, 3, (side, _i, j, _w, h) => (side === "top" ? "6" : side === "under" ? "2" : j >= h - 2 ? "9" : j < 2 ? "4" : side === "back" ? "8" : "5")),
  ...[-25, -5, 5, 25].flatMap((x) => block(x - 2, x + 2, 54, 58, -3.6, 3.6, () => "3")),
];
const swingSeat = (): Strip[] => [
  ...[-10, 10].flatMap((x) => block(x - 1, x + 1, -42, -1, -1, 1, (_s, _i, j) => (Math.floor(j / 2) % 3 === 0 ? "4" : "5"))),
  ...block(-12, 12, -45, -41, -6, 6, (side, _i, j) => (side === "top" ? (Math.floor(j / 2) % 3 === 1 ? "8" : "9") : side === "under" ? "2" : j >= 2 ? "5" : "3")),
];
/** how far it has swung: a few pushes to get going, and it dies down */
export function swingLean(age: number, left = Infinity): number {
  const push = Math.max(0, Math.min(1, age / 4, left / 3));
  return 0.5 * Math.sin((age / 2) * TAU) * push;
}
/** the top of the seat you have: out to the front, and up */
export const swingAtLean = (lean: number) => ({ near: Math.sin(lean) * SWING.long, up: SWING.top - Math.cos(lean) * SWING.long });
export const swingPieces = (lean: number | null, t: number): Piece[] => [
  { name: "swing_frame", at: [0, 0, 0] },
  { name: "swing_seat", at: [-SWING.apart, SWING.top, 0], turn: [-(lean ?? 0.02 * Math.sin(t)), 0, 0] },
  { name: "swing_seat", at: [SWING.apart, SWING.top, 0], turn: [-0.03 * Math.sin(t * 0.9 + 1), 0, 0] },
];

/* ---------- the slide ---------- */

/** the way down, from the edge to the end of it: across and up, in half pixels */
const CHUTE: [number, number][] = [[-6, 30], [0, 27], [6, 21.5], [12, 15.5], [18, 10.5], [23, 7.5], [28, 6], [34, 5.5]];
/** the ladder, its foot and its top */
const [RUNG0, RUNG1]: [number, number][] = [[-33, 0], [-20, 30]];
const PITCH = Math.hypot(40, 24.5);
const slide = (): Strip[] => {
  const bed = (z0: number, z1: number, up0: number, up1: number, ink: Strip["ink"], flip = false): Strip => {
    const posts = CHUTE.map(([x, y]): [P, P] => [[x / 2, (y + up0) / 2, z0 / 2], [x / 2, (y + up1) / 2, z1 / 2]]);
    return { posts: flip ? posts.reverse() : posts, w: Math.round(PITCH / 2), h: Math.max(1, Math.round(Math.abs(z1 - z0) / 2 || Math.abs(up1 - up0) / 2)), ink };
  };
  const at = (k: number): [number, number] => [RUNG0[0] + (RUNG1[0] - RUNG0[0]) * k, RUNG0[1] + (RUNG1[1] - RUNG0[1]) * k];
  // the block you climb up to, boarded like it is on the map
  const boards: Grain = (side, i, j, w) => {
    if (side === "top") return "9";
    const [post, face, gap] = side === "front" ? ["9", "8", "4"] : side === "back" ? ["8", "4", "2"] : ["5", "4", "3"];
    if (i < 3 || i > w - 4) return post;
    return j >= 26 ? "3" : Math.floor(j / 2) % 4 === 0 ? gap : face;
  };
  return [
    bed(9, -9, 0, 0, (_u, k) => (k > 0.25 && k < 0.5 ? "7" : k > 0.8 ? "9" : "6")), bed(-9, 9, -3, -3, () => "2"),
    ...[9, -9].flatMap((e) => [
      bed(e + 1.4, e + 1.4, -3, 4, (_u, k) => (k > 0.66 ? "9" : k > 0.33 ? "5" : "4")), bed(e - 1.4, e - 1.4, -3, 4, () => "4", true), bed(e + 1.4, e - 1.4, 4, 4, () => "6"),
    ]),
    ...block(27, 31, 0, 2.4, -7, 7, DIM), ...block(9, 13, 0, 11, -7, 7, DIM),
    ...block(-21, -5, 0, 30, -11, 11, boards),
    // something to hold on to at the top
    ...[-10, 10].flatMap((e) => [
      ...pole([-19, 30, e], [-19, 41, e], POLE, 3), ...pole([-19, 41, e], [-9, 41, e], POLE, 3), ...pole([-9, 41, e], [0, 30, e], POLE, 3),
    ]),
    ...[-8, 8].flatMap((e) => pole([RUNG0[0], 0, e], [RUNG1[0], RUNG1[1] + 2, e], POLE, 3)),
    ...[0.2, 0.45, 0.7].flatMap((k) => { const [x, y] = at(k); return block(x - 1.5, x + 1.5, y - 1.3, y + 1.3, -8, 8); }),
  ];
};
const along = (path: [number, number][], k: number): [number, number] => {
  const long = path.slice(1).map((p, i) => Math.hypot(p[0] - path[i][0], p[1] - path[i][1]));
  let s = k * long.reduce((a, b) => a + b, 0);
  for (let i = 0; i < long.length; i += 1) {
    if (s <= long[i] || i === long.length - 1) {
      const f = Math.min(1, s / long[i]);
      return [path[i][0] + (path[i + 1][0] - path[i][0]) * f, path[i][1] + (path[i + 1][1] - path[i][1]) * f];
    }
    s -= long[i];
  }
  return path[path.length - 1];
};
/** where your feet are on it, `k` of the way through each part of a turn:
 *  across and up, in drawn pixels */
export function onSlide(pose: "climb" | "peek" | "down" | "land" | "back", k: number): { across: number; up: number } {
  if (pose === "climb") return { across: (RUNG0[0] - 3 + (RUNG1[0] - RUNG0[0]) * k) / 2, up: (RUNG1[1] * Math.floor(k * 10)) / 20 };
  // over the top rung, a look round, and up to the edge
  if (pose === "peek") return { across: -11.5 + 5 * ease(k / 0.35) + 3.5 * ease((k - 0.65) / 0.35), up: 13.5 + 1.5 * ease(k / 0.35) };
  if (pose === "down") { const [x, y] = along(CHUTE, k); return { across: x / 2, up: y / 2 }; }
  if (pose === "land") { const off = ease(k / 0.3); return { across: 17 + 3.5 * off, up: 2.75 * (1 - off) }; }
  // round the near side of it, and not through
  return { across: 20.5 - 39 * k, up: 0 };
}

/* ---------- the bicycle ---------- */

/** in drawn pixels: how big its wheels are, and where things are along it */
const BIKE = { R: 4.9, REAR: -7, FORE: 7.2, CRANK: [0, 5.6] as [number, number], SEAT: [-3, 10.2] as [number, number], BARS: [4.4, 12.4] as [number, number] };
/** world units to one turn of the pedals, and of a wheel */
const PEDAL = 3.6;
const ROLL = (BIKE.R / 15) * TAU;
const bikeWheel = (): Strip[] => [
  ...hoop(9.8, 2.4, 2.4, (a) => (Math.floor(a * 5) % 2 ? "3" : "2"), "3"), ...hoop(7.6, 1.6, 1.4, "5", "9"),
  ...Array.from({ length: 6 }, (_, i) => { const a = (i / 6) * TAU; return rod([0, 0, 0], [Math.cos(a) * 6.6, Math.sin(a) * 6.6, 0], "5", 1); }).flat(),
  ...disc(2, 3, "4", "9"),
  ...block(3.4, 5.8, -1, 1, -1, 1, () => "6"), // one reflector, so that you see it go round
];
const arc = (x: number, r: number, from: number, to: number, ink: string, wide: number): Strip[] =>
  Array.from({ length: 9 }, (_, i) => from + ((to - from) * i) / 9).flatMap((a) => {
    const b = a + (to - from) / 9;
    return rod([x + Math.cos(a) * r, 9.8 + Math.sin(a) * r, 0], [x + Math.cos(b) * r, 9.8 + Math.sin(b) * r, 0], [ink, shade(ink, -1), shade(ink, -3)], wide);
  });
const bikeFrame = (): Strip[] => {
  const [rear, fore, crank, seat, bars, hub]: P[] = [[-14, 9.8, 0], [14.4, 9.8, 0], [0, 11.2, 0], [-6, 20.4, 0], [8.8, 24.8, 0], [8, 20, 0]];
  const tube: [string, string, string] = ["9", "5", "8"];
  const side = (p: P, z: number): P => [p[0], p[1], z];
  const weave: Grain = (s, i, j, _w, h) => (s === "top" ? "2" : s === "under" ? "1" : j >= h - 2 ? "9" : j < 2 ? "3" : Math.floor(i / 2) % 3 === 1 ? "4" : s === "right" ? "5" : "8");
  return [
    shadow(-17, 18, -3, 4),
    ...[-1.6, 1.6].flatMap((z) => [...rod(side(rear, z), side(crank, z / 2), "8", 1.6), ...rod(side(rear, z), side([-5.6, 19, 0], z / 2), "8", 1.6), ...rod(side(fore, z), side([10, 20.5, 0], z), "5", 1.6)]),
    ...rod(seat, crank, tube, 2.2), ...rod(crank, hub, tube, 2.2), ...rod([-5.4, 18.6, 0], hub, tube, 2.2), ...rod([7.8, 18.6, 0], bars, tube, 2.2),
    ...arc(-14, 11.6, 0.4, 2.9, "4", 3), ...arc(14.4, 11.6, 0.5, 2.6, "4", 3),
    // the saddle, with a spring under it
    ...part(-10, -2, 20.4, 22.4, -2.6, 2.6, "3", (s, i, j, w) => (s === "top" ? (i < 1 || i > w - 2 ? "3" : "4") : "")), ...part(-3, 1, 20.6, 22, -1.2, 1.2, "3"), ...rod([-8, 18.5, 0], [-8, 20.4, 0], "8", 1.6),
    // the bars, swept back to your hands, with a bell
    ...rod([8.8, 24.8, -7.6], [8.8, 24.8, 7.6], tube, 1.8),
    ...[-1, 1].flatMap((k) => [...rod([8.8, 24.8, 7.6 * k], [6, 24, 9 * k], tube, 1.8), ...rod([6.4, 24.1, 8.8 * k], [3, 23.4, 9 * k], "3", 1.9)]),
    ...block(7.6, 9.6, 25.4, 27.4, 3, 5, DIM),
    // a basket, a lamp, and a light on the back
    ...part(11, 19, 18, 25, -5.5, 5.5, "6", weave),
    ...part(18.5, 21, 14.5, 17.5, -1.5, 1.5, "8", (s) => (s === "right" ? "7" : "")), ...rod([10, 18.5, 0], [18.6, 15.8, 0], "8", 1),
    ...part(-26.6, -25.4, 10.5, 12.5, -1, 1, "6"), ...rod([-20, 20.6, 0], [-25.6, 12, 0], "5", 1),
    // a rack over the back wheel
    ...part(-19, -8, 21, 22, -3, 3, "8", (s, i) => (s === "top" ? "5" : i < 0 ? "" : "4")), ...[-3, 3].flatMap((z) => rod([-14, 9.8, z], [-17, 21, z], "8", 0.8)),
    // the guard of its chain
    ...block(-14, 1, 10.4, 14.4, 1.4, 2.6, IRON),
  ];
};
const bikeCrank = (): Strip[] => [
  ...shifted(hoop(3.2, 1.4, 0.8, "4", "5"), 0, 0, 1.9), ...disc(1.2, 5, "8", "9"),
  ...rod([0, 0, 2.6], [3.8, 0, 2.6], "9", 1), ...rod([0, 0, -2.6], [-3.8, 0, -2.6], "9", 1),
];
const pedal = (): Strip[] => part(-1.8, 1.8, -0.7, 0.7, -1.5, 1.5, "4");

/** along x is ahead. `rode`: how far it has come, in world units */
export function bikePieces(rode: number): Piece[] {
  const wheel = (-rode / ROLL) * TAU;
  const turn = (-rode / PEDAL) * TAU;
  const [cx, cy] = BIKE.CRANK;
  const out: Piece[] = [
    { name: "bike_frame", at: [0, 0, 0] },
    { name: "bike_wheel", at: [BIKE.REAR, BIKE.R, 0], turn: [0, 0, wheel] }, { name: "bike_wheel", at: [BIKE.FORE, BIKE.R, 0], turn: [0, 0, wheel] },
    { name: "bike_crank", at: [cx, cy, 0], turn: [0, 0, turn] },
  ];
  for (const side of [1, -1]) {
    const a = turn + (side > 0 ? 0 : Math.PI);
    const [px, py] = [cx + Math.cos(a) * 1.9, cy + Math.sin(a) * 1.9];
    out.push({ name: "bike_pedal", at: [px, py, side * 2.2] });
  }
  return out;
}
/* ---------- the merry-go-round ---------- */

const carouselBody = (): Strip[] => {
  const { DISC, ROOF, EAVES, DECK } = RIDE;
  const paint = ridePaint(0);
  // the paint it has on the map, as dark as the street is
  const night: Record<string, string> = { "7": "9", "6": "5", "9": "5", "8": "4", "5": "8", "4": "3" };
  const dark = (ch: string) => night[ch] ?? ch;
  const tent = (a: number, _z: number, r: number) => (r > RIDE.ROOF - 1.2 ? "6" : dark(paint.tent(a, r, 0, false)));
  const deck = (a: number, z: number, r: number) => (z > DECK - 0.01 && r > DISC - 1.4 ? "9" : z > 1.2 && z < 2.6 ? "4" : dark(paint.deck(a, z, r, 0.1)));
  return [
    ...spun([[DISC, 0], [DISC, DECK], [6, DECK]], deck),
    ...spun([[6, DECK], [6, EAVES + 1]], (a, z, r) => dark(paint.drum(a, z, r, 0))),
    ...spun([[6.6, EAVES - 5], [6.6, EAVES - 3.4]], () => "9"), ...spun([[7, DECK], [7, DECK + 1.6], [6, DECK + 1.6]], () => "4"),
    ...spun([[ROOF, EAVES - 4], [ROOF, EAVES + 1]], (a, z, r) => (z > EAVES - 0.8 ? "5" : dark(paint.hem(a, z, r, 0)))),
    ...spun([[ROOF, EAVES + 1], [6, EAVES + 13], [1, EAVES + 19]], tent),
    ...spun([[ROOF, EAVES + 1], [6, EAVES + 13]], tent, "2"),
    ...spun([[0, EAVES + 18.5], [1.6, EAVES + 19.2], [2, EAVES + 20.5], [1.6, EAVES + 21.6], [0, EAVES + 22.2]], (_a, z) => (z > EAVES + 20.6 ? "6" : "5")),
    ...rod([0, (EAVES + 21) * 2, 0], [0, (EAVES + 29) * 2, 0], "5", 2),
  ];
};
/** bulbs along the hem and round the deck, taking turns */
const carouselBulbs = (beat: string): Strip[] => {
  const { DISC, ROOF, EAVES } = RIDE;
  return [[ROOF + 0.3, EAVES + 0.4, 16], [DISC + 0.2, 1.9, 16]].flatMap(([r, y, n]) =>
    Array.from({ length: n }, (_, i) => {
      const a = ((i + 0.5) / n) * TAU;
      const on = i % 2 === Number(beat);
      const [x, z] = [Math.sin(a) * r * 2, Math.cos(a) * r * 2];
      return block(x - 1.6, x + 1.6, y * 2 - 1.6, y * 2 + 1.6, z - 1.6, z + 1.6, () => (on ? "7" : "8"));
    }).flat());
};
/** a wooden horse at a gallop, as big as the one on the map, on its pole. The
 *  same on either side of it, since it is seen from both */
const horse = (): Strip[] => {
  const wood: Grain = (side, _i, j, _w, h) => (side === "top" ? "7" : side === "under" ? "4" : side === "front" || side === "back" ? (j < 2 && h > 4 ? "9" : "6") : "9");
  const leg: Grain = (side, _i, j) => (side === "under" ? "1" : j < 2 ? "3" : side === "front" || side === "back" ? "6" : "5");
  const hair: Grain = (side) => (side === "top" ? "4" : side === "front" || side === "back" ? "3" : "2");
  const leather: Grain = (side, _i, j) => (side === "top" ? "8" : side === "under" ? "1" : j < 2 ? "5" : "4");
  const [w, h] = [HORSE_ART.horse_side[0].length, HORSE_ART.horse_side.length];
  const px = (x: number, y: number, z: number): P => [(x - w / 2) * 2, (h - y) * 2, z];
  return [
    // a strap across its chest, a lock of hair on its brow, and a nose, for when it comes at you
    ...block(-15, 10, 10, 20, -5, 5, (side, i, j, ...rest) => (side === "right" && j >= 6 && j < 8 ? "4" : wood(side, i, j, ...rest))),
    ...block(3, 11, 20, 26, -3.4, 3.4, wood), ...block(6, 14, 26, 35, -3, 3, (side, i, j, ...rest) => ((side === "front" || side === "back") && j >= 4 && j < 6 && (side === "front" ? i >= 4 && i < 6 : i >= 2 && i < 4) ? "1" : side === "right" && j >= 6 && i >= 2 && i < 4 ? "3" : wood(side, i, j, ...rest))),
    ...block(14, 20, 26, 31, -2.4, 2.4, (side, i, j, ...rest) => ((side === "front" ? i < 2 : side === "back" && i >= 4) ? "4" : side === "right" && j >= 2 && j < 4 && (i < 2 || i > 2) ? "3" : wood(side, i, j, ...rest))),
    ...[-2.6, 0.8].flatMap((z) => block(7, 9, 35, 38, z, z + 1.8, wood)),
    ...block(0.6, 3.4, 18, 27, -1.6, 1.6, hair), ...block(3.4, 6.4, 25, 36.4, -1.6, 1.6, hair),
    ...block(-19, -15, 15, 19, -1.6, 1.6, hair), ...block(-22, -18, 6, 17, -1.6, 1.6, hair),
    // two legs out ahead and two behind, one of each pair further on
    ...[[4, 8, 10, 1.2], [-15, -11, -18, 1.2]].flatMap(([a, b, c, z]) => [...block(a, b, 5, 11, z, z + 3.4, wood), ...block(c, c + 4, 0, 6, z, z + 3.4, leg)]),
    ...[[6, 8, -4.6], [-12, -14, -4.6]].flatMap(([a, c, z]) => [...block(a, a + 4, 5, 11, z, z + 3.4, wood), ...block(c, c + 4, 0, 6, z, z + 3.4, leg)]),
    // its saddle, on a cloth
    ...block(-8, 4, 13, 20.6, -5.8, 5.8, leather), ...block(-8, -5, 20, 24, -4, 4, leather), ...block(2, 4, 20, 23, -3, 3, leather),
    // the reins back to your hands, and stirrups
    ...[-1, 1].flatMap((k) => [...rod(px(17.6, 5.4, 2.6 * k), px(13, 9, 5 * k), "3", 1), ...rod(px(10.4, 11, 6.4 * k), px(10.6, 14.6, 7 * k), "4", 1)]),
    // twisted brass
    ...block(6, 8.4, -2, 84, -1.2, 1.2, (_s, _i, j) => (Math.floor(j / 2) % 4 === 0 ? "8" : "6")),
  ];
};
const rideUp = (angle: number) => RIDE.DECK + 3.5 + 1.6 * Math.sin(angle * RIDE.HORSES);
export const horseAngle = (t: number, i: number) => carouselTurn(t) + (i / RIDE.HORSES) * TAU;
/** where a horse is, and your shoes on it: across, near and up */
export const onHorse = (t: number, i: number) => {
  const a = horseAngle(t, i);
  return { angle: a, across: Math.sin(a) * RIDE.RING - Math.cos(a) * 1.5, near: Math.cos(a) * RIDE.RING + Math.sin(a) * 1.5, up: rideUp(a) + 4 };
};
export const carouselPieces = (t: number): Piece[] => {
  const turn = carouselTurn(t);
  return [
    { name: "carousel_body", at: [0, 0, 0], turn: [0, turn, 0] }, { name: `carousel_bulbs#${Math.floor(t * 2.5) % 2}`, at: [0, 0, 0], turn: [0, turn, 0] },
    ...Array.from({ length: RIDE.HORSES }, (_, i): Piece => {
      const a = horseAngle(t, i);
      return { name: "carousel_horse", at: [Math.sin(a) * RIDE.RING, rideUp(a), Math.cos(a) * RIDE.RING], turn: [0, a, 0] };
    }),
  ];
};

/* ---------- the big wheel ---------- */

const WHEEL = { R: 26, HUB: 37, CABINS: 8, SECONDS: 20 };
const wheelAngle = (t: number) => ((t / WHEEL.SECONDS) % 1) * TAU;
/** where its spokes end, in half pixels */
const RIM = WHEEL.R * 2 - 1;
const wheelStand = (): Strip[] => [
  ...[-1, 1].flatMap((k) => [
    ...[-1, 1].flatMap((i) => pole([27 * i, 0, 15 * k], [1.5 * i, WHEEL.HUB * 2, 13 * k], ["8", "3"], 4.4)),
    ...shifted(coarse(disc(5, 3, "4", "9")), 0, WHEEL.HUB * 2, 15 * k),
  ]),
  ...rod([0, WHEEL.HUB * 2, -14], [0, WHEEL.HUB * 2, 14], "4", 4),
  ...block(-32, 32, 0, 3, -17, 17, (side, i, j, w, h) => (side === "top" ? (i < 2 || j < 2 || i > w - 3 || j > h - 3 ? "5" : Math.floor(i / 2) % 4 ? "4" : "3") : side === "under" ? "1" : "4")),
];
/** one ring, in the middle of its cabins: it is the night you see through it */
const wheelRing = (): Strip[] => [
  ...coarse(hoop(WHEEL.R * 2, 3.6, 5, (a) => (Math.cos(a) > 0.2 ? "6" : "4"), (a) => (Math.cos(a) > -0.3 ? "9" : "5"))),
  ...coarse(hoop(WHEEL.R * 2 - 9, 2.2, 3, "4", "8")),
  ...Array.from({ length: 8 }, (_, i) => {
    const a = (i / 8) * TAU;
    return pole([Math.sin(a) * 3, Math.cos(a) * 3, 0], [Math.sin(a) * (RIM - 2), Math.cos(a) * (RIM - 2), 0], ["5", "4"], 2.6);
  }).flat(),
];
const wheelBulbs = (beat: string): Strip[] =>
  Array.from({ length: 16 }, (_, i) => {
    // two between every two cabins
    const a = ((Math.floor(i / 2) + 0.5) / 8) * TAU + (i % 2 ? 0.08 : -0.08);
    const on = i % 2 === Number(beat);
    const [x, y] = [Math.sin(a) * (RIM - 0.8), Math.cos(a) * (RIM - 0.8)];
    return coarse(part(x - 1.9, x + 1.9, y - 1.9, y + 1.9, -3.6, 3.6, "7", () => (on ? "7" : "8")));
  }).flat();
/** an open tub, no more than that, so that it is you that is seen */
const wheelCabin = (): Strip[] => {
  // a lit lip, its side with a band painted on it, and narrower below like a boat
  const tub: Grain = (side, _i, j) => {
    const [lip, face, band] = side === "back" ? ["5", "4", "3"] : side === "front" ? ["6", "5", "3"] : ["9", "8", "3"];
    return side === "top" ? "6" : side === "under" ? "2" : j >= 8 ? lip : j >= 4 && j < 6 ? band : face;
  };
  const keel: Grain = (side) => (side === "top" ? "3" : side === "under" ? "1" : side === "front" ? "8" : side === "back" ? "3" : "4");
  return [
    ...block(-9, 9, -12, -9, -8, 8, keel), ...block(-12.4, 12.4, -9, -6.5, -12, 12, keel),
    ...coarse([
      ...part(-14, 14, -7, 3, 12, 13.8, "5", tub), ...part(-14, 14, -7, 3, -13.8, -12, "5", tub),
      ...part(12.2, 14, -7, 3, -12, 12, "8", tub), ...part(-14, -12.2, -7, 3, -12, 12, "8", tub),
    ]),
  ];
};
/** which one you got into at `since` */
const cabinOf = (since: number) => Math.round(((Math.PI - wheelAngle(since)) / TAU) * WHEEL.CABINS) % WHEEL.CABINS;
const cabinAt = (a: number) => ({ across: Math.sin(a) * WHEEL.R, up: WHEEL.HUB + Math.cos(a) * WHEEL.R });
/** the one you got into at `since`: where its floor is, across and up */
export function cabinNow(t: number, since: number): { across: number; up: number } {
  const { across, up } = cabinAt(wheelAngle(t) + (cabinOf(since) / WHEEL.CABINS) * TAU);
  return { across, up: up - 1.6 };
}
/** `since`: when you got in, if you are up in it */
export const wheelPieces = (t: number, since?: number): Piece[] => [
  { name: "ferris_stand", at: [0, 0, 0] },
  { name: "ferris_ring", at: [0, WHEEL.HUB, 0], turn: [0, 0, -wheelAngle(t)] },
  { name: `ferris_bulbs#${Math.floor(t * 1.5) % 2}`, at: [0, WHEEL.HUB, 0], turn: [0, 0, -wheelAngle(t)] },
  ...Array.from({ length: WHEEL.CABINS }, (_, i): Piece => {
    const { across, up } = cabinAt(wheelAngle(t) + (i / WHEEL.CABINS) * TAU);
    return { name: since !== undefined && i === (cabinOf(since) + WHEEL.CABINS) % WHEEL.CABINS ? "ferris_yours" : "ferris_cabin", at: [across, up, 0], turn: [0, 0, 0.045 * Math.sin(t * 1.6 + i * 2.1)] };
  }),
];

/* ---------- the tram ---------- */

/** its three doors, by their column in the drawing, and how high they are */
const DOORS = [8, 28, 48];
const TALL = 1 / Math.cos(0.62);
const DOOR = { w: 6, h: 13 * TALL, up: 1.2 + 7 * TALL };
const leaf = (): Strip[] =>
  // a tall pane in a dark frame
  block(-3, 3, 0, DOOR.h * 2, -0.6, 0.6, (side, i, j, w, h) => (side === "top" ? "5" : side !== "front" && side !== "back" ? "3" : j < 4 || j > h - 4 ? "4" : i < 2 || i > w - 3 ? "5" : j > h * 0.4 ? "6" : "8"));
/** wheels you can see go round: four to a side */
const TRAM_WHEELS = [-20, -15, 15, 20];
const tramWheel = (): Strip[] => [
  ...hoop(5.4, 2, 2, "3", "4"), ...disc(3.6, 1.4, "3", (a) => (Math.floor((a / TAU) * 4 + 0.25) % 2 ? "3" : "2")), ...disc(1.2, 2, "3", "8"),
];
/** what a pair of them turns in, up under its floor: nearly lost in its own shade */
const tramTruck = (): Strip[] => [...block(-11.5, 11.5, 3, 12, -18.6, 18.6, () => "1"), ...block(-3.4, 3.4, 4, 9, -19.6, 19.6, ledge("4", "3", "4", "1"))];
const tramLamp = (): Strip[] => [...disc(3.2, 2, "4", "9"), ...shifted(disc(2.2, 2.4, "7", "7"), 0, 0, 0)];
/** how far they are open: while it stands at either end of its line */
export function tramDoors(t: number): number {
  const stood = (t % (TRAM_RUN + TRAM_STAND)) - TRAM_RUN;
  return ease(Math.min((stood - 0.5) / 0.7, (TRAM_STAND - 0.5 - stood) / 0.7));
}
/** `open`: how far its doors are; `gone`: how far along it is, in world units */
export const tramPieces = (open: number, gone: number): Piece[] => [
  ...DOORS.flatMap((c) => [1, -1].flatMap((side) => [-1, 1].map((half): Piece => ({
    name: "tram_door", at: [c + 3 - 31 + half * (1.5 + 2.8 * open), DOOR.up, side * (10.25 + 0.25 * open)],
  })))),
  ...TRAM_WHEELS.flatMap((x) => [1, -1].map((side): Piece => ({ name: "tram_wheel", at: [x, 2.7, side * 9.9], turn: [0, 0, (-gone * 15) / 2.7] }))),
  ...[-17.5, 17.5].map((x): Piece => ({ name: "tram_truck", at: [x, 0, 0] })),
  ...[1, -1].flatMap((end) => [-5.5, 5.5].map((z): Piece => ({ name: "tram_lamp", at: [end * 31.2, 11.5, z], turn: [0, Math.PI / 2, 0] }))),
];

/* ---------- the observatory: its dome and its telescope ---------- */

const SLOTS = [0.7, 2.4, 4.4];
const dome = (what: string): Strip[] => {
  const { BASE, DOME } = TOWER;
  const wide = SLOTS[Number(what)];
  return spun(domeProfile, (a, z, r) => {
    if (z < BASE) return z > BASE - 1 ? "4" : z < BASE - 4 ? "5" : Math.floor((a / TAU) * 24) % 2 && z > BASE - 3.4 && z < BASE - 1.8 ? "4" : "9";
    const [x, near] = [Math.sin(a) * r, Math.cos(a) * r];
    if (near > -3 && Math.abs(x) < wide) return wide < 1 ? "4" : "1";
    if (near > -3.6 && Math.abs(x) < wide + 0.9) return "7"; // the rails its shutters run on
    const k = (z - BASE) / DOME;
    // plates, one a shade off the next
    const plate = Math.floor((a / TAU) * 16) % 2 ? -1 : 0;
    return shade(k > 0.52 ? "7" : k > 0.16 ? "6" : "9", plate);
  });
};
/** along x, as long as it gets, with a finder on top */
const SCOPE = 34;
const scope = (): Strip[] => {
  const lit = (up: number, top: string, mid: string, low: string) => (up > 0.45 ? top : up > -0.4 ? mid : low);
  return [
    ...turnedAlong([[5.4, 6], [5.4, 36], [4.4, 36], [4.4, 58], [6, 58], [6, 68], [5, 68], [4.8, 64], [0.1, 64]], (x, up) =>
      x >= 63.9 && x < 64.1 ? (up > 0.3 ? "9" : "3") : x > 58 ? lit(up, "7", "6", "5") : [35, 36, 24, 12].some((e) => Math.abs(x - e) < 1) ? lit(up, "7", "6", "8") : x > 36 ? lit(up, "6", "5", "4") : lit(up, "9", "8", "4")),
    ...shifted(turnedAlong([[1.6, 14], [1.6, 34], [0.1, 34]], (_x, up) => lit(up, "7", "9", "5")), 0, 8, 0),
    ...part(17, 19, 5, 7, -1, 1, "4"), ...part(29, 31, 5, 7, -1, 1, "4"),
  ];
};
/** three things it looks at, one after another: how far round, and how high */
const AIMS: [number, number][] = [[-52, 50], [-30, 62], [-52, 50], [-76, 44]];
/** `open`: 0 shut, 1 open */
export function domePieces(open: number, t: number): Piece[] {
  const n = Math.floor(t / 4);
  const k = ease(((t / 4) % 1) / 0.4);
  const [was, is] = [AIMS[(n + 3) % 4], AIMS[n % 4]];
  const aim = (i: 0 | 1) => (AIMS[0][i] * (1 - ease((open - 0.9) * 10)) + (was[i] + (is[i] - was[i]) * k) * ease((open - 0.9) * 10)) * (Math.PI / 180);
  const [turn, up] = [aim(0), aim(1)];
  const long = ease((open - 0.4) / 0.6);
  return [
    { name: `obs_dome#${open < 0.1 ? 0 : open < 0.45 ? 1 : 2}`, at: [0, 0, 0], turn: [0, turn, 0] },
    ...(long > 0.05 ? [{ name: "obs_scope", at: [0, TOWER.BASE + 2, 0] as P, turn: [0, turn - Math.PI / 2, up] as P, long: (long * SCOPE) / SCOPE }] : []),
  ];
}

/* ---------- your house: what stands out from its walls ---------- */

const houseTrim = (): Strip[] => {
  const stone: Grain = (side, i, j, _w, _h, base) => (side === "top" ? "5" : (i + j * 5) % 11 === 0 ? "1" : shade(base, noise(Math.floor((i + j * 5) / 11), j) > 0.6 ? 1 : 0));
  const sill = (x0: number, x1: number, z: number) => part(x0, x1, 16, 18.4, z, z + 3.4, "9");
  const leaves = Array.from({ length: 9 }, (_, i) => {
    const [x, h] = [5.5 + i * 2.7, 1.6 + noise(i, 3) * 3.4];
    return [...part(x - 1.3, x + 1.3, 14.4, 14.4 + h, 36 + (i % 2), 38.4 + (i % 2), i % 3 ? "5" : "8"), ...(i % 3 === 1 ? part(x - 0.9, x + 0.9, 14 + h, 16 + h, 36.6, 38.6, "7") : [])];
  }).flat();
  return [
    ...part(-45, 45, 0, 3.6, -36, 36, "4", stone),
    ...[-1, 1].flatMap((i) => [-1, 1].flatMap((k) => part(43.5 * i - 1.8, 43.5 * i + 1.8, 3.6, 48, 34.5 * k - 1.8, 34.5 * k + 1.8, "9"))),
    // a box of flowers under the window by the door
    ...sill(3, 31.5, 34.5), ...part(4, 30.5, 10, 14.8, 34.5, 40, "4"), ...leaves, ...part(7, 9, 7, 10, 34.5, 37, "3"), ...part(25, 27, 7, 10, 34.5, 37, "3"),
    // a little roof over the door, and a lantern beside it
    ...part(-38, -7, 45.5, 47.2, 34.5, 44, "5"), ...[-36.5, -9].flatMap((x) => rod([x, 39, 35], [x, 45.5, 42], "4", 1.6)),
    ...rod([-5, 38, 34.5], [-5, 38, 38.5], "3", 1.2), ...part(-6.6, -3.4, 31, 36.5, 37, 40.2, "f", (side, _i, j, _w, h) => (side === "top" || side === "under" ? "2" : j === 0 || j === h - 1 ? "2" : j > h / 2 ? "g" : "f")),
    ...part(-7, -3, 36.5, 37.6, 36.6, 40.6, "3"),
  ];
};
/** its door is the one painted on the wall, as on the map */
export const housePieces = (): Piece[] => [{ name: "house_trim", at: [0, 0, 0] }];

/* ---------- the pictures: their light on the paving ---------- */

/** how bright it is just now, 0 to 3, and it thins out towards the back row */
const filmLight = (what: string): Strip[] => {
  const much = Number(what);
  return [quad([-50, 0.35, 44], [50, 0.35, 44], [50, 0.35, -26], [-50, 0.35, -26], 100, 70, (i, j) => {
    const edge = Math.min(i, 99 - i) / 16;
    const k = (0.15 + (j / 70) * 0.85) * Math.min(1, edge) * (0.25 + much * 0.25);
    return BAYER[j % 4][i % 4] / 16 < k * 0.75 ? (much > 2 ? "4" : "3") : null;
  })];
};
const BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];

/** everything here, by name; what comes after the # goes in */
const PARTS: Record<string, (what: string) => Strip[]> = {
  swing_frame: swingFrame, swing_seat: swingSeat,
  orn_slide: slide,
  bike_frame: bikeFrame, bike_wheel: bikeWheel, bike_crank: bikeCrank, bike_pedal: pedal,
  carousel_body: carouselBody, carousel_bulbs: carouselBulbs, carousel_horse: horse,
  ferris_stand: wheelStand, ferris_ring: wheelRing, ferris_bulbs: wheelBulbs, ferris_cabin: wheelCabin, ferris_yours: wheelCabin,
  tram_door: leaf, tram_wheel: tramWheel, tram_truck: tramTruck, tram_lamp: tramLamp,
  obs_dome: (what) => toned(dome(what), -2), obs_scope: () => toned(scope(), -1),
  house_trim: () => toned(houseTrim(), -1),
  film_light: filmLight,
};
/** and none of it finer than you are; the light of the pictures is only light */
export const MADE: Record<string, (what: string) => Strip[]> = Object.fromEntries(
  Object.entries(PARTS).map(([name, make]) => [name, name === "film_light" ? make : (what: string) => plain(make(what))]),
);
