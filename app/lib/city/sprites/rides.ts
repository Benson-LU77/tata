/**
 * The things you can get on, as they are to stand next to, in parts that move:
 * the seat of a swing on its chains, the wheels of a bicycle, the cabins of the
 * big wheel. What each part is made of is in MADE, in half pixels; where the
 * parts are just now is a list of pieces, in drawn ones.
 */

import type { Strip } from "./solid";
import { finer, shade } from "./fine";
import { type Grain, type P, disc, hoop, noise, part, plank, quad, rod, shadow, shifted, turnedAlong } from "./joinery";
import { sawn } from "./thick";
import { HORSE_ART, RIDE, carouselTurn, ridePaint } from "./turning";
import { TOWER, domeProfile } from "./aloft";
import { LANDMARKS_PX, TRAM_RUN, TRAM_STAND } from "./landmarks";
import { inkOf } from "./toys";
import { spun } from "./solid";

/** a part, where it is, how it is turned (about x, y and z), and how far it is
 *  drawn out along itself */
export type Piece = { name: string; at: P; turn?: P; long?: number };

const TAU = Math.PI * 2;
/** the place between two states that take their time */
const ease = (p: number) => { const k = Math.min(1, Math.max(0, p)); return k * k * (3 - 2 * k); };
/** something long between two places */
const between = (name: string, a: P, b: P): Piece => {
  const [x, y, z] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const long = Math.hypot(x, y, z) || 1e-3;
  return { name, at: a, turn: [0, Math.atan2(-z, x), Math.asin(y / long)], long };
};
const STEEL: [string, string, string] = ["6", "9", "5"];

/* ---------- the swings ---------- */

export const SWING = { top: 34.5, long: 26, apart: 7.5 };
const swingFrame = (): Strip[] => [
  ...[-1, 1].flatMap((i) => [
    ...[-1, 1].flatMap((k) => [
      ...rod([35 * i, 0, 19 * k], [33 * i, 70, 2 * k], STEEL, 3),
      ...part(35 * i - 3, 35 * i + 3, 0, 2, 19 * k - 3, 19 * k + 3, "4"),
    ]),
    ...rod([34.3 * i, 25, -12.5], [34.3 * i, 25, 12.5], ["6", "8", "4"], 2.4),
    ...part(33 * i - 3, 33 * i + 3, 66, 74, -4, 4, "8", (side, a, b, w) => ((side === "front" || side === "back") && b === 4 && (a === 1 || a === w - 2) ? "3" : "")),
    shadow(15 * i - 12, 15 * i + 12, -7, 7),
  ]),
  ...part(-38, 38, 69, 72.5, -2, 2, "9", (side, i) => (side === "front" && i % 19 === 9 ? "5" : "")),
  ...[-25.5, -4.5, 4.5, 25.5].flatMap((x) => part(x - 1.5, x + 1.5, 67, 73.5, -2.6, 2.6, "4")),
];
const swingSeat = (): Strip[] => [
  ...[-10.5, 10.5].flatMap((x) => [
    // links: every other one is seen edge on
    ...part(x - 1, x + 1, -50, 0, -0.5, 0.5, "9", (_s, i, j) => (j % 4 === 3 ? (i ? null : "5") : j % 4 === 1 ? "7" : "6")),
    ...part(x - 0.5, x + 0.5, -50, 0, -1, 1, "5", (_s, _i, j) => (j % 4 > 1 ? "9" : null)),
    ...part(x - 1.6, x + 1.6, -52, -49.5, -3, 3, "4"),
  ]),
  ...part(-12, 12, -54.5, -52, -6, 6, "8", plank(3, [1.5])),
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
    return { posts: flip ? posts.reverse() : posts, w: Math.round(PITCH), h: Math.max(1, Math.round(Math.abs(z1 - z0) || Math.abs(up1 - up0))), ink };
  };
  const shine: Strip["ink"] = (u, k) => {
    const i = Math.floor(u * PITCH);
    if (k < 0.07 || k > 0.93) return "5";
    // polished by everybody who ever came down it
    if (k > 0.3 && k < 0.42) return i % 17 < 12 ? "7" : "6";
    if (k > 0.5 && k < 0.56) return i % 23 < 7 ? "7" : "6";
    return i % 24 === 0 ? "5" : k > 0.75 ? "9" : "6";
  };
  const lip: Strip["ink"] = (_u, k) => (k > 0.8 ? "7" : k > 0.35 ? "9" : "8");
  const roof = (a: P, b: P, tip: P, dark: boolean): Strip => ({
    posts: [[a, tip], [b, tip]], w: 30, h: 26,
    ink: (s, k) => (k < 0.07 ? "5" : Math.floor(s * 6) % 2 ? (dark ? "9" : "7") : dark ? "3" : "4"),
  });
  const [x0, x1, z, y0, y1] = [-12, -1, 7, 31, 41];
  const tip: P = [(x0 + x1) / 2, y1, 0];
  const at = (k: number): [number, number] => [RUNG0[0] + (RUNG1[0] - RUNG0[0]) * k, RUNG0[1] + (RUNG1[1] - RUNG0[1]) * k];
  return [
    shadow(-22, 2, -12, 12),
    // the chute, its sides, and its feet
    bed(9, -9, 0, 0, shine), bed(-9, 9, -1.5, -1.5, () => "3"),
    ...[9, -9].flatMap((e) => [bed(e, e, -1.5, 5, lip), bed(e, e, -1.5, 5, () => "8", true), bed(e + 1, e - 1, 5, 5, () => "7")]),
    ...[-8, 8].flatMap((e) => [...part(11, 13, 0, 15, e - 1, e + 1, "5"), ...part(30, 32, 0, 5, e - 1, e + 1, "5"), ...part(9.5, 14.5, 0, 1.2, e - 2.5, e + 2.5, "3")]),
    // where you sit down, on four posts under a striped roof
    ...part(-21, -5, 27.5, 30, -12, 12, "8", plank(5, [2])),
    ...[-20, -6].flatMap((x) => [-11, 11].flatMap((e) => part(x - 1, x + 1, 0, 62, e - 1, e + 1, "9"))),
    ...[-11, 11].flatMap((e) => [
      ...rod([-20, 41, e], [-6, 41, e], ["7", "6", "5"], 1.8), ...[-16.5, -13, -9.5].flatMap((x) => rod([x, 30, e], [x, 41, e], "5", 1)),
      ...rod([-20, 2, e], [-6, 26, e], "5", 1.2), ...rod([-6, 2, e], [-20, 26, e], "5", 1.2),
    ]),
    roof([x0, y0, z], [x1, y0, z], tip, false), roof([x1, y0, z], [x1, y0, -z], tip, true),
    roof([x1, y0, -z], [x0, y0, -z], tip, false), roof([x0, y0, -z], [x0, y0, z], tip, true),
    { posts: [[[x0, y0, -z], [x0, y0, z]], [[x1, y0, -z], [x1, y0, z]]], w: 1, h: 1, ink: () => "2" },
    ...part(-14, -12, 82, 86, -1, 1, "7"),
    // the ladder, and something to hold on to at the top
    ...[-8, 8].flatMap((e) => [
      ...rod([RUNG0[0], 0, e], [RUNG1[0], RUNG1[1], e], STEEL, 2),
      ...rod([RUNG0[0] + 3, 15, e], [RUNG1[0] - 1, 43, e], ["7", "6", "5"], 1.4), ...rod([RUNG0[0] + 3, 15, e], [RUNG0[0] + 7.5, 15, e], "6", 1.4),
    ]),
    ...[0.12, 0.3, 0.48, 0.66, 0.84].flatMap((k) => { const [x, y] = at(k); return part(x - 1.6, x + 1.6, y - 0.8, y + 0.8, -8, 8, "6"); }),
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
  if (pose === "peek") return { across: -6.5, up: 15 };
  if (pose === "down") { const [x, y] = along(CHUTE, k); return { across: x / 2, up: y / 2 }; }
  if (pose === "land") return { across: 20.5, up: 0 };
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
  ...hoop(9.8, 1.7, 1.8, (a) => (Math.floor(a * 9) % 2 ? "3" : "1"), (a) => (Math.floor((a / TAU) * 4) % 4 === 0 ? "4" : "3")),
  ...hoop(8.1, 0.9, 1.2, "6", "7"),
  ...Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * TAU; return rod([0, 0, i % 2 ? 0.9 : -0.9], [Math.cos(a) * 7.6, Math.sin(a) * 7.6, 0], "9", 0.5); }).flat(),
  ...disc(1.5, 3, "8", "6"),
  ...part(5, 7, -0.8, 0.8, 0.4, 1, "7"), // one reflector, so that you see it go round
];
const arc = (x: number, r: number, from: number, to: number, ink: string, wide: number): Strip[] =>
  Array.from({ length: 9 }, (_, i) => from + ((to - from) * i) / 9).flatMap((a) => {
    const b = a + (to - from) / 9;
    return rod([x + Math.cos(a) * r, 9.8 + Math.sin(a) * r, 0], [x + Math.cos(b) * r, 9.8 + Math.sin(b) * r, 0], [ink, shade(ink, -1), shade(ink, -3)], wide);
  });
const bikeFrame = (): Strip[] => {
  const [rear, fore, crank, seat, bars, hub]: P[] = [[-14, 9.8, 0], [14.4, 9.8, 0], [0, 11.2, 0], [-6, 20.4, 0], [8.8, 24.8, 0], [8, 20, 0]];
  const tube: [string, string, string] = ["7", "6", "9"];
  const side = (p: P, z: number): P => [p[0], p[1], z];
  const weave: Grain = (s, i, j, w, h, base) => (j >= h - 1 ? "7" : j === 0 ? "4" : s === "top" || s === "under" ? null : (i + j) % 2 ? base : shade(base, -2));
  return [
    shadow(-17, 18, -3, 4),
    ...[-1.6, 1.6].flatMap((z) => [...rod(side(rear, z), side(crank, z / 2), "9", 1), ...rod(side(rear, z), side([-5.6, 19, 0], z / 2), "9", 1), ...rod(side(fore, z), side([10, 20.5, 0], z), "9", 1.1)]),
    ...rod(seat, crank, tube, 1.8), ...rod(crank, hub, tube, 2), ...rod([-5.4, 18.6, 0], hub, tube, 1.8), ...rod([7.8, 18.6, 0], bars, tube, 2),
    ...arc(-14, 11.6, 0.4, 2.9, "5", 2.4), ...arc(14.4, 11.6, 0.5, 2.6, "5", 2.4),
    // the saddle, with a spring under it
    ...part(-10, -2, 20.4, 22.4, -2.6, 2.6, "3", (s, i, j, w) => (s === "top" ? (i < 1 || i > w - 2 ? "3" : "4") : "")), ...part(-3, 1, 20.6, 22, -1.2, 1.2, "3"), ...rod([-8, 18.5, 0], [-8, 20.4, 0], "8", 1.6),
    // the bars, swept back to your hands, with a bell
    ...rod([8.8, 24.8, -7.6], [8.8, 24.8, 7.6], tube, 1.3),
    ...[-1, 1].flatMap((k) => [...rod([8.8, 24.8, 7.6 * k], [6, 24, 9 * k], tube, 1.3), ...rod([6.4, 24.1, 8.8 * k], [3, 23.4, 9 * k], "3", 1.9)]),
    ...part(7.6, 9.6, 25.4, 27, 3, 5, "7"),
    // a basket, a lamp, and a light on the back
    ...part(11, 19, 18, 25, -5.5, 5.5, "6", weave), ...shifted(part(11, 19, 18, 25, -5.5, 5.5, "4", (s) => (s === "under" ? "" : null)), 0, 0.2, 0),
    ...part(18.5, 20.5, 14.5, 17, -1.3, 1.3, "9", (s) => (s === "right" ? "7" : "")), ...rod([10, 18.5, 0], [18.6, 15.8, 0], "8", 1),
    ...part(-26.6, -25.4, 10.5, 12.5, -1, 1, "6"), ...rod([-20, 20.6, 0], [-25.6, 12, 0], "5", 1),
    // a rack over the back wheel
    ...part(-19, -8, 21, 22, -3, 3, "8", (s, i) => (s === "top" && i % 3 === 1 ? "4" : "")), ...[-3, 3].flatMap((z) => rod([-14, 9.8, z], [-17, 21, z], "8", 0.8)),
    // the chain, and its guard
    ...part(-14, 1, 12.6, 14.4, 1.6, 2.4, "5"), ...part(-14, 0, 8.2, 8.8, 1.7, 2.1, "8", (_s, i) => (i % 2 ? "3" : "8")),
  ];
};
const bikeCrank = (): Strip[] => [
  ...shifted(hoop(3.2, 0.9, 0.8, "8", "9"), 0, 0, 1.9), ...disc(1, 5, "6", "7"),
  ...rod([0, 0, 2.6], [3.8, 0, 2.6], "9", 1), ...rod([0, 0, -2.6], [-3.8, 0, -2.6], "9", 1),
];
const pedal = (): Strip[] => part(-1.8, 1.8, -0.7, 0.7, -1.5, 1.5, "4");

/** the inks of your sleeves, your legs and your shoes, on the amber ramp */
export type Dress = { sleeve: string; leg: string; shoe: string };
export const dressOf = (you: Record<string, string[]>): Dress => {
  const amber = (ch: string) => (/[0-9]/.test(ch) ? "abcdefghij"[Number(ch)] : ch);
  const side = you.you_E_i;
  return { sleeve: amber(inkOf(side[16].slice(5, 9))), leg: shade(amber(inkOf(side[20])), -1), shoe: amber(inkOf(side[22])) };
};
/** a bend between two places: two lengths of `half` each, the joint forward */
const joint = (a: P, b: P, reach: number): P => {
  const [x, y] = [b[0] - a[0], b[1] - a[1]];
  const d = Math.min(Math.hypot(x, y), reach * 2 - 0.01) || 1;
  const out = Math.sqrt(reach * reach - (d * d) / 4);
  return [a[0] + x / 2 - (y / d) * out, a[1] + y / 2 + (x / d) * out, (a[2] + b[2]) / 2];
};
/** along x is ahead. `rode`: how far it has come, in world units */
export function bikePieces(rode: number, you: Dress | null): Piece[] {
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
    if (!you) continue;
    const [hip, ankle]: P[] = [[-2.4, 10.4, side * 2.1], [px - 0.4, py + 1.2, side * 2.6]];
    const knee = joint(hip, ankle, 4);
    const [far, grip]: P[] = [[-1.6, 14.6, side * 3.9], [2.4, 12.4, side * 4.5]];
    out.push(
      between(`limb#${you.leg}3.2`, hip, knee), between(`limb#${you.leg}2.8`, knee, ankle),
      between(`limb#${you.shoe}2.6`, [ankle[0] - 1, ankle[1] - 0.6, ankle[2]], [ankle[0] + 2, ankle[1] - 0.6, ankle[2]]),
      between(`limb#${you.sleeve}2.8`, far, grip), between("limb#g2.6", [grip[0] - 0.4, grip[1], grip[2]], [grip[0] + 1.3, grip[1] - 0.1, grip[2]]),
    );
  }
  return out;
}
/** how high you sit on it: the hem of your coat */
export const BIKE_SEAT = 9.6;
/** an arm or a leg, a drawn pixel long until it is drawn out; rounded a little */
const limb = (what: string): Strip[] => {
  const [ink, t] = [what[0], Number(what.slice(1))];
  const grain: Grain = (side, _i, j, _w, h) => shade(ink, side === "top" ? 1 : side === "under" ? -2 : j === h - 1 ? 1 : j === 0 ? -2 : 0);
  return [...part(0, 2, -t, t, -t * 0.7, t * 0.7, ink, grain), ...part(0, 2, -t * 0.7, t * 0.7, -t, t, ink, grain)];
};

/* ---------- the merry-go-round ---------- */

const carouselBody = (): Strip[] => {
  const { DISC, ROOF, EAVES, DECK } = RIDE;
  const paint = ridePaint(0);
  const tent = (a: number, _z: number, r: number) => paint.tent(a, r, 0, false);
  const deck = (a: number, z: number, r: number) => paint.deck(a, z, r, 0.1);
  return [
    ...spun([[DISC, 0], [DISC, DECK], [6, DECK]], deck),
    ...spun([[6, DECK], [6, EAVES + 1]], (a, z, r) => paint.drum(a, z, r, 0)),
    ...spun([[6.6, EAVES - 5], [6.6, EAVES - 3.4]], () => "7"), ...spun([[7, DECK], [7, DECK + 1.6], [6, DECK + 1.6]], () => "8"),
    ...spun([[ROOF, EAVES - 4], [ROOF, EAVES + 1]], (a, z, r) => paint.hem(a, z, r, 0)),
    ...spun([[ROOF, EAVES + 1], [6, EAVES + 13], [1, EAVES + 19]], tent),
    ...spun([[ROOF, EAVES + 1], [6, EAVES + 13]], tent, "2"),
    ...spun([[0, EAVES + 18.5], [1.6, EAVES + 19.2], [2, EAVES + 20.5], [1.6, EAVES + 21.6], [0, EAVES + 22.2]], (_a, z) => (z > EAVES + 20.6 ? "7" : "9")),
    ...rod([0, (EAVES + 21) * 2, 0], [0, (EAVES + 29) * 2, 0], "6", 1.6),
  ];
};
/** bulbs along the hem and round the deck, taking turns */
const carouselBulbs = (beat: string): Strip[] => {
  const { DISC, ROOF, EAVES } = RIDE;
  return [[ROOF + 0.3, EAVES + 0.4, 24], [DISC + 0.2, 1.9, 24]].flatMap(([r, y, n]) =>
    Array.from({ length: n }, (_, i) => {
      const a = ((i + 0.5) / n) * TAU;
      const on = i % 2 === Number(beat);
      const [x, z] = [Math.sin(a) * r * 2, Math.cos(a) * r * 2];
      return part(x - 1.2, x + 1.2, y * 2 - 1.2, y * 2 + 1.2, z - 1.2, z + 1.2, on ? "7" : "4", () => (on ? "7" : "4"));
    }).flat());
};
/** the horse there always was, cut out as thick as a horse is, on its pole */
const horse = (): Strip[] => {
  const art = HORSE_ART.horse_side;
  const [w, h] = [art[0].length, art.length];
  const cut = (x: number, y: number): [number, number][] => {
    if (y > 13) return [[-3.4, -1], [1, 3.4]];
    if (x < 4) return [[-0.8, 0.8]];
    if (x > 13 || y < 8) return [[-1.7, 1.7]];
    return [[-3.4, 3.4]];
  };
  const body = sawn(finer(art), (x, y) => cut(x >> 1, y >> 1).map(([a, b]): [number, number] => [a * 2, b * 2]));
  const px = (x: number, y: number, z: number): P => [(x - w / 2) * 2, (h - y) * 2, z];
  return [
    ...shifted(body.map((s) => ({ ...s, posts: s.posts.map(([a, b]): [P, P] => [[a[0] / 2, a[1] / 2, a[2] / 2], [b[0] / 2, b[1] / 2, b[2] / 2]]) })), 0, 0, 0),
    // a bridle, and the reins back to your hands
    ...[-1, 1].flatMap((k) => [...rod(px(17.6, 7.4, 3.9 * k), px(13, 9.6, 5 * k), "2", 0.9), ...rod(px(17.6, 7.4, 3.9 * k), px(16, 3.6, 3.8 * k), "2", 0.9),
      // stirrups
      ...rod(px(10.4, 11, 7.2 * k), px(10.6, 14.6, 7.6 * k), "3", 0.8)]),
    // twisted brass
    ...part(6, 8.4, -2, 84, -1.2, 1.2, "6", (_s, i, j) => ((i + j) % 6 < 2 ? "7" : (i + j) % 6 === 5 ? "8" : "6")),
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

const WHEEL = { R: 29, HUB: 50, CABINS: 8, SECONDS: 20 };
const wheelAngle = (t: number) => ((t / WHEEL.SECONDS) % 1) * TAU;
/** where its spokes end, in half pixels */
const RIM = WHEEL.R * 2 - 1;
const wheelStand = (): Strip[] => [
  ...[-1, 1].flatMap((k) => [
    ...[-1, 1].flatMap((i) => [...rod([32 * i, 2, 24 * k], [1.5 * i, WHEEL.HUB * 2, 21 * k], ["8", "5", "4"], 3.6), ...part(32 * i - 5, 32 * i + 5, 0, 3, 24 * k - 5, 24 * k + 5, "4")]),
    ...rod([24 * -1, 25, 23.3 * k], [24, 25, 23.3 * k], ["8", "5", "4"], 2.2), ...rod([-15, 50, 22.4 * k], [15, 50, 22.4 * k], ["8", "5", "4"], 2),
    ...rod([-24, 25, 23.3 * k], [15, 50, 22.4 * k], "8", 1.2), ...rod([24, 25, 23.3 * k], [-15, 50, 22.4 * k], "8", 1.2),
    ...shifted(disc(6, 3, "8", (_a, _z, r) => (r > 2.3 ? "9" : r > 1.4 ? "4" : "7")), 0, WHEEL.HUB * 2, 22 * k),
  ]),
  // where you get on
  ...part(-26, 26, 0, 2.6, -19, 19, "8", plank(4, [2])), ...part(-20, 20, 0, 1.2, 19, 24, "5"),
];
const wheelRing = (): Strip[] => [
  ...[-17, 17].flatMap((z) => [
    ...shifted(hoop(WHEEL.R * 2, 2.6, 2, "5", (a) => (Math.floor((a / TAU) * 64) % 8 === 0 ? "4" : z > 0 ? "9" : "8")), 0, 0, z),
    ...shifted(hoop(33, 1.6, 1.4, "4", "5"), 0, 0, z),
    ...Array.from({ length: 8 }, (_, i) => {
      const a = ((i + 0.5) / 8) * TAU;
      const at = (r: number, by = 0): P => [Math.sin(a + by) * r, Math.cos(a + by) * r, z];
      return [...rod(at(4), at(RIM), ["9", "8", "5"], 1.7), ...rod(at(32), at(RIM - 1, 0.35), "5", 0.8), ...rod(at(32), at(RIM - 1, -0.35), "5", 0.8)];
    }).flat(),
  ]),
  ...disc(5, 40, "5", "7"), ...disc(7, 36, "8", "9"),
  ...Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * TAU; return rod([Math.sin(a) * RIM, Math.cos(a) * RIM, -18], [Math.sin(a) * RIM, Math.cos(a) * RIM, 18], "5", 1.8); }).flat(),
];
const wheelBulbs = (beat: string): Strip[] =>
  Array.from({ length: 32 }, (_, i) => {
    const a = ((i + 0.5) / 32) * TAU;
    const on = i % 2 === Number(beat);
    const [x, y] = [Math.sin(a) * RIM, Math.cos(a) * RIM];
    return [-18.6, 18.6].flatMap((z) => part(x - 1, x + 1, y - 1, y + 1, z - 0.8, z + 0.8, "7", () => (on ? "7" : "5")));
  }).flat();
/** hung from its top: a tub with a door, four posts and a roof */
const wheelCabin = (): Strip[] => {
  const tub: Grain = (side, i, j, w, h) => {
    if (side === "top" || j === h - 1) return "6";
    if (j === 0) return "4";
    if (side === "front" || side === "back") {
      if (i === Math.floor(w / 2) - 5 || i === Math.floor(w / 2) + 4) return "5"; // the door
      if (i === Math.floor(w / 2) + 2 && j === h - 4) return "3";
    }
    return j === 3 ? "4" : i < 2 || i > w - 3 ? "5" : side === "back" ? "8" : "9";
  };
  return [
    ...part(-16, 16, -40, -38.6, -12, 12, "4"),
    ...part(-16, 16, -40, -31, 11, 12, "6", tub), ...part(-16, 16, -40, -31, -12, -11, "6", tub),
    ...part(15, 16, -40, -31, -11, 11, "9", tub), ...part(-16, -15, -40, -31, -11, 11, "9", tub),
    ...part(-14, 14, -35, -33, -11, -5, "5", plank(2, [2])),
    ...[-15.5, 15.5].flatMap((x) => [-11.5, 11.5].flatMap((z) => part(x - 0.6, x + 0.6, -31, -4, z - 0.6, z + 0.6, "9"))),
    ...part(-18, 18, -4.5, -2, -14, 14, "8", (side, i, j) => (side === "top" ? "" : side === "under" ? "2" : j === 0 ? (i % 4 < 2 ? null : "6") : Math.floor(i / 4) % 2 ? "6" : "4")),
    ...part(-14, 14, -2, -0.5, -10, 10, "5"), ...part(-8, 8, -0.5, 1, -5, 5, "8"),
    ...part(-1.5, 1.5, 0, 3, -13, 13, "5"),
  ];
};
const cabinAt = (a: number) => ({ across: Math.sin(a) * WHEEL.R, up: WHEEL.HUB + Math.cos(a) * WHEEL.R });
/** the one you got into at `since`: where its floor is, across and up */
export function cabinNow(t: number, since: number): { across: number; up: number } {
  const k = Math.round(((Math.PI - wheelAngle(since)) / TAU) * WHEEL.CABINS);
  const { across, up } = cabinAt(wheelAngle(t) + (k / WHEEL.CABINS) * TAU);
  return { across, up: up - 19.5 };
}
export const wheelPieces = (t: number): Piece[] => [
  { name: "ferris_stand", at: [0, 0, 0] },
  { name: "ferris_ring", at: [0, WHEEL.HUB, 0], turn: [0, 0, -wheelAngle(t)] },
  { name: `ferris_bulbs#${Math.floor(t * 1.5) % 2}`, at: [0, WHEEL.HUB, 0], turn: [0, 0, -wheelAngle(t)] },
  ...Array.from({ length: WHEEL.CABINS }, (_, i): Piece => {
    const { across, up } = cabinAt(wheelAngle(t) + (i / WHEEL.CABINS) * TAU);
    return { name: "ferris_cabin", at: [across, up, 0], turn: [0, 0, 0.045 * Math.sin(t * 1.6 + i * 2.1)] };
  }),
];

/* ---------- the tram ---------- */

/** its three doors, by their column in the drawing, and how high they are */
const DOORS = [8, 28, 48];
const TALL = 1 / Math.cos(0.62);
const DOOR = { w: 6, h: 13 * TALL, up: 1.2 + 7 * TALL };
const leaf = (): Strip[] => {
  const art = finer(LANDMARKS_PX.tram_side.slice(24, 37).map((r) => r.slice(8, 14)));
  return part(-3, 3, 0, DOOR.h * 2, -0.6, 0.6, "3", (side, i, j, w, h) => {
    if (side !== "front" && side !== "back") return "";
    if (i === 0 || i === w - 1) return "3";
    const c = art[Math.min(art.length - 1, Math.floor((1 - (j + 0.5) / h) * art.length))][Math.min(11, 3 + i)];
    return c === "." ? "3" : c;
  });
};
/** wheels you can see go round: four to a side */
const TRAM_WHEELS = [-20, -15, 15, 20];
const tramWheel = (): Strip[] => [
  ...hoop(5.4, 1.4, 2, "4", "6"), ...disc(4, 1.4, "3", (a, _z, r) => (r < 0.8 ? "9" : Math.floor((a / TAU) * 6 + 0.25) % 2 ? "4" : "2")),
];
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
    if (Math.abs(Math.sin(a * 6)) * r < 0.9) return k > 0.5 ? "9" : "8";
    return k > 0.52 ? "7" : k > 0.16 ? "6" : "9";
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
    ...sill(3, 31.5, 34.5), ...part(4, 30.5, 10, 14.8, 34.5, 40, "4", plank(6, [2])), ...leaves, ...part(7, 9, 7, 10, 34.5, 37, "3"), ...part(25, 27, 7, 10, 34.5, 37, "3"),
    // a little roof over the door, and a lantern beside it
    ...part(-38, -7, 45.5, 47.2, 34.5, 44, "5", plank(8, [1])), ...[-36.5, -9].flatMap((x) => rod([x, 39, 35], [x, 45.5, 42], "4", 1.6)),
    ...rod([-5, 38, 34.5], [-5, 38, 38.5], "3", 1.2), ...part(-6.6, -3.4, 31, 36.5, 37, 40.2, "f", (side, _i, j, _w, h) => (side === "top" || side === "under" ? "2" : j === 0 || j === h - 1 ? "2" : j > h / 2 ? "g" : "f")),
    ...part(-7, -3, 36.5, 37.6, 36.6, 40.6, "3"),
  ];
};
/** the door itself, by its hinge: how it looks with the lights as they are */
const houseDoor = (home: string): Strip[] =>
  part(0.4, 23, 0, 41, -0.8, 0.8, "d", (side, i, j, w, h) => {
    if (side !== "front" && side !== "back") return "b";
    if (i < 1 || i >= w - 1 || j < 1 || j >= h - 1) return "b";
    const [x, y] = [i / w, j / h];
    if (y > 0.58 && y < 0.8 && x > 0.3 && x < 0.7) return Math.abs(x - 0.5) < 0.04 ? "b" : home === "home" ? "g" : "f";
    if (Math.abs(x - (side === "front" ? 0.84 : 0.16)) < 0.05 && Math.abs(y - 0.45) < 0.03) return "g";
    const panel = (x > 0.16 && x < 0.44) || (x > 0.56 && x < 0.84);
    return panel && y > 0.1 && y < 0.38 ? (y > 0.35 || x < 0.2 || (x > 0.56 && x < 0.6) ? "b" : "i") : i % 6 === 0 ? "c" : "d";
  });
/** `ajar`: how far open it is */
export const housePieces = (home: boolean, ajar: number): Piece[] => [
  { name: "house_trim", at: [0, 0, 0] }, { name: `house_door#${home ? "home" : "shut"}`, at: [-17, 1.8, 17.8], turn: [0, -1.75 * ajar, 0] },
];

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
export const MADE: Record<string, (what: string) => Strip[]> = {
  swing_frame: swingFrame, swing_seat: swingSeat,
  orn_slide: slide,
  bike_frame: bikeFrame, bike_wheel: bikeWheel, bike_crank: bikeCrank, bike_pedal: pedal, limb,
  carousel_body: carouselBody, carousel_bulbs: carouselBulbs, carousel_horse: horse,
  ferris_stand: wheelStand, ferris_ring: wheelRing, ferris_bulbs: wheelBulbs, ferris_cabin: wheelCabin,
  tram_door: leaf, tram_wheel: tramWheel, tram_lamp: tramLamp,
  obs_dome: dome, obs_scope: scope,
  house_trim: houseTrim, house_door: houseDoor,
  film_light: filmLight,
};
