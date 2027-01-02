/**
 * What stands about in the street, put together out of its real parts: for
 * walking past. It is drawn the way the towers are, with no line round it, and
 * what there is to see on the front of a thing is taken from its own drawing,
 * so that it is the one you know from the map. All of it in half pixels.
 */
import { SPRITES } from "./data";
import { plain, shade } from "./fine";
import {
  DIM, type Grain, IRON, type P, TOWN, block, disc, half, hoop, laidDown, lathe, lowered, moved, noise, pole, quad, rod, shadow, shifted, turnedAlong,
} from "./joinery";
import type { Strip } from "./solid";
import { sawn } from "./thick";
import type { SpunPaint } from "./turning";

type Tone = number | ((x: number, y: number) => number);

/* ---------- taken from the drawing ---------- */

const drawing = (name: string): string[] => SPRITES[`orn_${name}`] ?? SPRITES[name];
/** one dot of it, so much darker; a line inside it is only dark */
const dot = (rows: string[], x: number, y: number, by: Tone): string | null => {
  const ch = rows[y]?.[x];
  if (ch === undefined || ch === ".") return null;
  return ch === "0" ? "1" : shade(ch, typeof by === "number" ? by : by(x, y));
};
/** its front is the drawing, from this column on and up from this row */
const face = (name: string, x0: number, foot: number, by: Tone = -1, rest: Grain = TOWN): Grain => {
  const rows = drawing(name);
  return (side, i, j, w, h, base) =>
    (side === "front" ? dot(rows, x0 + Math.floor(i / 2), foot - Math.floor(j / 2), by) ?? "4" : rest(side, i, j, w, h, base));
};
/** part of it without the line round it, the rest left out */
const bare = (name: string, keep: (x: number, y: number) => boolean, by: Tone = -1): string[] => {
  const rows = drawing(name);
  const open = (x: number, y: number) => (rows[y]?.[x] ?? ".") === ".";
  return rows.map((row, y) => [...row].map((ch, x) => {
    if (ch === "." || !keep(x, y)) return ".";
    if (ch === "0" && [-1, 0, 1].some((i) => [-1, 0, 1].some((j) => open(x + i, y + j)))) return ".";
    return dot(rows, x, y, by)!;
  }).join(""));
};
const within = (x0: number, x1: number, y0: number, y1: number) => (x: number, y: number) => x >= x0 && x <= x1 && y >= y0 && y <= y1;
/** cut out of a board so thick */
const cut = (rows: string[], thick: number, z = 0): Strip[] => sawn(rows, () => [[(z - thick / 2) / 2, (z + thick / 2) / 2]]);
/** and carved: thicker the further in from its edge */
const carved = (rows: string[], most: number, z = 0): Strip[] => {
  const gone = (x: number, y: number) => (rows[y]?.[x] ?? ".") === ".";
  return sawn(rows, (x, y) => {
    let d = 1;
    while (d < most && ![[d, 0], [-d, 0], [0, d], [0, -d]].some(([i, j]) => gone(x + i, y + j))) d += 1;
    const deep = Math.round(most * Math.sqrt(1 - (1 - d / most) ** 2) * 2) / 2;
    return [[z / 2 - deep, z / 2 + deep]];
  });
};
/** a round picture of it, seen from both sides */
const dial = (name: string, cx: number, cy: number, r: number, z: number, by: Tone): Strip[] => {
  const rows = drawing(name);
  const n = Math.ceil(r) * 2 + 1;
  const at = (i: number, j: number) => {
    const [x, y] = [i - (n - 1) / 2, j - (n - 1) / 2];
    return Math.hypot(x, y) > r + 0.3 ? null : dot(rows, Math.round(cx + x), Math.round(cy - y), by);
  };
  return [
    quad([-n, -n, z], [n, -n, z], [n, n, z], [-n, n, z], n, n, at),
    quad([n, -n, -z], [-n, -n, -z], [-n, n, -z], [n, n, -z], n, n, at),
  ];
};

/* ---------- round, and sloping ---------- */

/** the light comes from the front and a little to the left */
const lit = (a: number): number => { const c = Math.cos(a + 0.6); return c > 0.75 ? 1 : c > 0.1 ? 0 : c > -0.6 ? -2 : -3; };
const round = (base: string): SpunPaint => (a) => shade(base, lit(a));
/** round, with its drawing on the near side. `cx`: the middle of it there */
const wrapped = (name: string, cx: number, base: string, [low, high]: [number, number] = [0, Infinity], by: Tone = -1): SpunPaint => {
  const rows = drawing(name);
  return (a, z, r, side) => {
    const ch = Math.cos(a) > 0.25 && z >= low && z < high ? dot(rows, Math.round(cx + side * r), rows.length - 1 - Math.floor(z), by) : null;
    return ch === null || ch === "1" && Math.abs(side) > 0.8 ? shade(base, lit(a)) : ch;
  };
};
type Slope = (side: "front" | "back" | "left" | "right", i: number, j: number, h: number) => string;
/** four sides leaning in, `[how wide, how deep]` from the middle, and a lid */
const hip = ([x0, z0]: [number, number], y0: number, [x1, z1]: [number, number], y1: number, ink: Slope, lid = "9"): Strip[] => {
  const tall = Math.max(1, Math.round(Math.hypot(y1 - y0, Math.min(x0 - x1, z0 - z1)) / 2));
  const sheet = (side: Parameters<Slope>[0], a: P, b: P, c: P, d: P): Strip => {
    const wide = Math.max(1, Math.round(Math.hypot(a[0] - b[0], a[2] - b[2]) / 2));
    const mix = (p: P, q: P, k: number): P => half([p[0] + (q[0] - p[0]) * k, p[1], p[2] + (q[2] - p[2]) * k]);
    return {
      posts: Array.from({ length: 9 }, (_, i) => [mix(a, b, i / 8), mix(d, c, i / 8)]),
      w: wide, h: tall, ink: (s, k) => ink(side, Math.floor(s * wide), Math.floor(k * tall), tall),
    };
  };
  return [
    sheet("front", [-x0, y0, z0], [x0, y0, z0], [x1, y1, z1], [-x1, y1, z1]),
    sheet("back", [x0, y0, -z0], [-x0, y0, -z0], [-x1, y1, -z1], [x1, y1, -z1]),
    sheet("right", [x0, y0, z0], [x0, y0, -z0], [x1, y1, -z1], [x1, y1, z1]),
    sheet("left", [-x0, y0, -z0], [-x0, y0, z0], [-x1, y1, z1], [-x1, y1, -z1]),
    quad([-x1, y1, z1], [x1, y1, z1], [x1, y1, -z1], [-x1, y1, -z1], x1, z1, () => lid),
    quad([-x0, y0, -z0], [x0, y0, -z0], [x0, y0, z0], [-x0, y0, z0], 1, 1, () => "1"),
  ];
};
/** a roof: a course of it in shade now and then, and its lower edge */
const tiled: Slope = (side, _i, j) => {
  const base = { front: "5", left: "8", right: "4", back: "4" }[side];
  return j === 0 ? shade(base, 2) : j % 3 === 0 ? shade(base, -2) : base;
};
/** on all four corners */
const four = (x: number, z: number, make: (x: number, z: number) => Strip[]): Strip[] => [[-x, z], [x, z], [-x, -z], [x, -z]].flatMap(([a, b]) => make(a, b));
const post = (t: number, y0: number, y1: number, grain: Grain = TOWN) => (x: number, z: number) => block(x - t, x + t, y0, y1, z - t, z + t, grain);
/** slats, with a dark gap between them */
const slats = (every: number, upright: boolean): Grain => (side, i, j, w, h, base) => {
  if (side === "top" || side === "under") return "2";
  const at = Math.floor((upright ? i : j) / 2) % every;
  return at === 0 ? "2" : TOWN(side, i, j, w, h, base) ?? "8";
};

/* ---------- things with a front ---------- */

const vending = (): Strip[] => [
  shadow(-21, 21, -14, 16),
  ...block(-16, 16, 0, 4, -10, 10, IRON),
  // the lamp in it is on: only the case is dark
  ...block(-18, 18, 4, 56, -12, 12, face("vending", 1, 26, (x, y) => (x > 2 && x < 15 && y > 1 && y < 20 ? 0 : -1), (side, i, j, w, h, base) => {
    // a seam round the sheet of its side, and a grille low at the back
    const edge = i > 3 && i < w - 4 && j > 7 && j < h - 6;
    const on = edge && (i < 6 || i > w - 7 || j < 10 || j > h - 9);
    const grille = side === "back" && i > 9 && i < w - 10 && j > 12 && j < 24 && Math.floor(j / 2) % 2 === 0;
    return side !== "top" && side !== "under" && (on || grille) ? "2" : TOWN(side, i, j, w, h, base);
  })),
];
const phonebooth = (): Strip[] => {
  const pane: Grain = (side, i, j, w, h, base) => {
    if (side === "front") return face("phonebooth", 2, 26, -1)(side, i, j, w, h, base);
    const frame = side === "right" ? "4" : side === "back" ? "4" : "8";
    const [x, y] = [Math.floor(i / 2), Math.floor(j / 2)];
    if (x < 2 || x > w / 2 - 3 || y < 5 || y > h / 2 - 2 || y === 12) return y < 5 && y > 1 && x > 2 && x < w / 2 - 3 ? shade(frame, -1) : frame;
    return (x + y) % 9 < 2 ? "4" : "2";
  };
  const sign: Grain = (side, i, j, w, h, base) => {
    if (side !== "front" && side !== "left" && side !== "right") return TOWN(side, i, j, w, h, base);
    return face("phonebooth", 1, 7, 0)("front", Math.round((i / w) * 36), j, 36, h, base);
  };
  return [
    shadow(-20, 20, -18, 20),
    ...block(-18, 18, 0, 4, -17, 17, TOWN), ...block(-16, 16, 4, 44, -15, 15, pane), ...block(-18, 18, 44, 50, -17, 17, sign),
    ...hip([17, 16], 50, [11, 10], 56, (side, _i, j) => (j === 0 ? "9" : { front: "5", left: "8", right: "4", back: "4" }[side])),
  ];
};
const newsbox = (): Strip[] => [
  shadow(-19, 19, -11, 13),
  ...four(12, 6, post(2, 2, 13, IRON)), ...four(12, 6, post(3, 0, 2, IRON)),
  ...block(-17, 17, 12, 50, -10, 10, face("newsbox", 1, 19, (x, y) => (x > 3 && x < 15 && y > 4 && y < 14 ? 0 : -1))), ...block(-18, 18, 48, 51, -11, 11),
];
const bookbox = (): Strip[] => [
  shadow(-15, 15, -10, 12),
  ...block(-12, 12, 0, 4, -9, 9, DIM), ...block(-4, 4, 4, 16, -4, 4, DIM), ...block(-23, 23, 16, 19, -12, 12),
  ...block(-20, 20, 19, 41, -10, 10, face("bookbox", 2, 18, (x, y) => (y > 7 && x > 2 && x < 21 ? 0 : -1))),
  ...hip([24, 14], 41, [9, 3], 55, tiled),
];
const milkbox = (): Strip[] => [
  shadow(-23, 23, -12, 14),
  ...[-13, 0, 13].flatMap((x) => [-5, 5].flatMap((z) => shifted(lathe(
    [[4, 8], [4, 22], [2, 27], [2, 30], [2.6, 30], [2.6, 33], [0.1, 33]], (a, y) => (y > 15 ? shade("8", lit(a)) : shade("6", lit(a))), 12), x, 0, z))),
  ...block(-20, 20, 0, 16, -10, 10, face("milkbox", 1, 15, -1, slats(3, false))),
];
const signpost = (): Strip[] => [
  shadow(-13, 13, -10, 11),
  ...block(-10, 10, 0, 3, -8, 8, DIM), ...block(-5, 5, 3, 7, -5, 5, DIM), ...block(-3, 3, 7, 56, -3, 3), ...block(-2, 2, 56, 59, -2, 2),
  ...cut(bare("signpost", within(0, 23, 4, 11)), 7), ...cut(bare("signpost", within(0, 23, 13, 21)), 7),
];
/** a seat for the wait, from here to there */
const seat = (x0: number, x1: number): Strip[] => [
  ...[x0 + 3, x1 - 3].flatMap((x) => [...block(x - 2, x + 2, 0, 12, 2, 5, IRON), ...block(x - 2, x + 2, 0, 25, -6, -3, IRON)]),
  ...block(x0, x1, 12, 15, -5, 6, TOWN), ...block(x0, x1, 20, 26, -5, -2, TOWN),
];
const busstop = (): Strip[] => [
  shadow(-23, 27, -9, 11),
  ...block(-20, -2, 0, 3, -8, 8, DIM), ...block(-13, -9, 3, 38, -2, 2, DIM),
  ...block(-22, 0, 17, 35, -4, 4, face("busstop", 2, 22, (x, y) => (x > 2 && x < 12 && y > 15 ? 0 : -1))),
  ...shifted([...hoop(13, 2.5, 7, round("8"), "5"), ...disc(11, 5, "3", "3"), ...dial("busstop", 7, 7, 5.2, 2.8, 0)], -11, 48, 0),
  ...seat(3, 27),
];
const foodcart = (): Strip[] => {
  const stripe = (i: number) => (Math.floor(i / 6) % 2 ? "4" : "6");
  const awning = (z0: number, z1: number, flip: boolean): Strip[] => {
    const [a, b, c, d]: P[] = [[-33, 41, z1], [29, 41, z1], [29, 51, z0], [-33, 51, z0]];
    const ink = (i: number, j: number) => (j === 0 ? "3" : shade(stripe(flip ? 61 - i * 2 : i * 2), flip ? -2 : -1));
    return [quad(...(flip ? [b, a, d, c] as const : [a, b, c, d] as const), 31, 6, ink), quad(...(flip ? [a, b, c, d] as const : [b, a, d, c] as const), 31, 6, () => "2")];
  };
  const wheel = [...hoop(8, 2.4, 3, "4", "4"), ...disc(2.2, 4, "5", "6"), ...rod([-6, 0, 0], [6, 0, 0], "8", 1.6), ...rod([0, -6, 0], [0, 6, 0], "8", 1.6)];
  const shelf: Grain = (side, i, j, w, h, base) => (side === "front" && j < 14 ? face("foodcart", 3, 13, 0)(side, i, j, w, h, base) : side === "front" ? "1" : side === "top" ? "5" : "4");
  return [
    shadow(-34, 30, -18, 20),
    ...block(-33, 29, 50, 54, -12, 12, (side, i) => (side === "top" ? stripe(i) : side === "under" ? "1" : side === "front" || side === "back" ? shade(stripe(i), -1) : "4")),
    ...awning(12, 19, false), ...awning(-12, -19, true),
    ...block(-30, 27, 28, 50, -12, -10, shelf), ...four(28, 11, post(1, 28, 50)).map((s) => s),
    ...block(-33, 30, 25, 29, -15, 15), ...block(-30, 27, 9, 25, -12, 12, face("foodcart", 3, 22)),
    ...[-19, 15].flatMap((x) => [13, -13].flatMap((z) => shifted(wheel, x, 8, z))),
    // a paper lantern, lit
    ...shifted([...lathe([[2, 30], [4.5, 32], [5, 36], [4.5, 40], [2, 42]], (_a, z) => (Math.floor(z) % 2 ? "7" : "6"), 12), ...block(-1, 1, 42, 50, -1, 1, IRON)], 33, 0, 9),
  ];
};
const flowerbed = (): Strip[] => {
  const bloom = bare("flowerbed", within(0, 29, 0, 12)).map((row) => row.replace(/[3458]/g, (c) => ({ "3": "2", "4": "3", "5": "4", "8": "3" })[c]!));
  const soil: Grain = (side, i, j, w, h, base) =>
    (side === "top" ? (i < 2 || j < 2 || i >= w - 2 || j >= h - 2 ? "9" : noise(Math.floor(i / 2), Math.floor(j / 2)) > 0.7 ? "3" : "2") : face("flowerbed", 1, 17)(side, i, j, w, h, base));
  return [
    shadow(-30, 30, -13, 14),
    ...four(22, 7, post(3, 0, 3, IRON)), ...block(-28, 28, 2, 13, -11, 11, soil),
    ...cut(bloom, 2, 5), ...lowered(cut(bloom.map((row) => [...row].reverse().join("")), 2, -4), 1),
  ];
};

/* ---------- things you walk round ---------- */

const postbox = (): Strip[] => [
  shadow(-17, 17, -15, 17),
  ...lathe([[15, 0], [15, 4], [13, 5], [13, 38], [15.5, 39], [15.5, 42], [13, 46], [9, 49], [4, 51], [0.1, 51.5]], wrapped("postbox", 8, "5", [5, 19])),
];
const hydrant = (): Strip[] => [
  shadow(-13, 13, -12, 14),
  ...lathe([[11, 0], [11, 4], [8.5, 5], [8.5, 22], [11, 23], [11, 25], [9.5, 29], [5.5, 33], [2.5, 34], [2.5, 37], [0.1, 37]], (a, z) => shade(z > 11 && z < 13 ? "9" : "5", lit(a))),
  ...shifted(turnedAlong([[0.1, -15], [4.5, -15], [4.5, -11], [3.2, -11], [3.2, 11], [4.5, 11], [4.5, 15], [0.1, 15]], (_x, up) => (up > 0.5 ? "9" : up > -0.3 ? "8" : "3")), 0, 15, 0),
  ...shifted([...disc(5, 4, "4", "8"), ...disc(2, 6, "3", "6")], 0, 15, 9),
];
const streetclock = (): Strip[] => [
  shadow(-12, 12, -11, 12),
  ...lathe([[10, 0], [10, 3], [8, 4], [7, 7], [4, 9], [3.2, 11], [3.2, 27], [5, 28], [5, 30], [6.5, 32], [6.5, 35], [2, 36]], round("8")),
  ...shifted([...hoop(15, 3, 9, round("8"), "5"), ...disc(13, 6, "3", "3"), ...dial("streetclock", 8, 9, 6, 3.4, 0)], 0, 49, 0),
  ...lathe([[3, 63], [2, 65], [0.1, 68]], round("5"), 12),
];
const waterpump = (): Strip[] => {
  const iron = round("5");
  return [
    shadow(-29, 14, -12, 13),
    ...block(-27, 12, 0, 5, -10, 10, (side, i, j, w, h, base) => (side !== "top" && Math.floor(i / 2) % 7 === 0 ? "3" : TOWN(side, i, j, w, h, base))),
    ...shifted(lathe([[8, 5], [8, 9], [5.5, 10], [5.5, 35], [7, 36], [7, 39], [5, 42], [2.5, 43], [2.5, 50], [4, 50], [4, 53], [0.1, 53]], (a, z, r, s) => (Math.abs(z - 15) < 0.6 ? "4" : iron(a, z, r, s))), -2, 0, 0),
    ...block(-21, -6, 28, 32, -2, 2), ...block(-23, -19, 23, 32, -2, 2), ...block(-22, -20, 18, 22, -1, 1, () => "7"),
    ...shifted([...lathe([[5, 5], [6.5, 16]], round("8"), 16), ...lathe([[6.5, 16], [0.1, 15.9]], (_a, _z, r) => (r > 2.6 ? "9" : "6"), 16)], -21, 0, 0),
    ...rod([0, 46, 0], [25, 53, 0], ["9", "5", "3"], 3), ...rod([24, 53, 0], [26, 44, 0], ["9", "5", "3"], 3),
  ];
};
const gramophone = (): Strip[] => {
  const horn: [number, number][] = [[2.5, -12], [3.5, -6], [6, 0], [11, 5], [18, 8], [21, 8.5]];
  const petal = (a: number) => Math.floor(((a + Math.PI / 8) / (2 * Math.PI)) * 8 + 8) % 2;
  // it leans back a little, to be heard further off
  const tip = ([x, y, z]: P): P => [x, y * Math.cos(0.22) + z * Math.sin(0.22), z * Math.cos(0.22) - y * Math.sin(0.22)];
  return [
    shadow(-29, 25, -18, 19),
    ...block(-27, 23, 0, 3, -17, 17), ...block(-25, 21, 3, 15, -15, 15, face("gramophone", 3, 26)),
    ...shifted(lathe([[13, 15.5], [13, 17], [0.1, 17]], (_a, _z, r) => (r < 1.6 ? "7" : r < 2.8 ? "4" : Math.floor(r * 1.5) % 2 ? "2" : "3")), -3, 0, 1),
    ...block(10, 15, 15, 20, -13, -8, DIM), ...rod([12, 19, -11], [6, 42, -12], ["6", "9", "4"], 4),
    ...shifted(moved(laidDown([
      ...lathe(horn, (a) => shade("8", lit(a) - petal(a))),
      ...lathe([...horn].reverse(), (a, _z, r) => (r < 3 ? "1" : shade(r < 6 ? "4" : "5", petal(a) - (Math.cos(a) > 0.3 ? 0 : 1) + (r > 9.6 ? 2 : 0)))),
    ]), tip), 4, 42, 0),
    ...rod([21, 9, 6], [27, 9, 6], "9", 2), ...rod([26, 9, 6], [26, 15, 6], "9", 2), ...block(25, 28, 14, 18, 5, 8, () => "3"),
  ];
};
const telescope = (): Strip[] => {
  const [c, s] = [Math.cos(0.48), Math.sin(0.48)];
  const tube = turnedAlong([[0.1, -25], [6.5, -25], [6.5, -18], [5.4, -18], [5.4, 1], [4.4, 1], [4.4, 16], [3.4, 16], [3.4, 23], [0.1, 23]], (x, up) => {
    const ring = Math.abs(x + 18) < 1.4 || Math.abs(x - 1) < 1.2 || Math.abs(x - 16) < 1.2;
    return ring ? "3" : x < -24.6 ? "2" : up > 0.6 ? "6" : up > -0.1 ? "5" : up > -0.7 ? "4" : "3";
  });
  return [
    shadow(-14, 16, -14, 13),
    ...([[-13, 9], [15, 9], [1, -14]] as const).flatMap(([x, z]) => pole([x, 0, z], [1, 26, 0], ["9", "4"], 2.6)),
    ...block(-3, 5, 24, 30, -3, 3, IRON),
    ...shifted(moved(tube, ([x, y, z]) => [x * c - y * s, x * s + y * c, z]), 1, 36, 0),
  ];
};
const weathervane = (): Strip[] => [
  shadow(-22, 22, -20, 22),
  ...lathe([[21, 0], [21, 3], [18, 5], [12, 10], [6, 15], [2.2, 18], [2.2, 38], [0.1, 38]], (a, z) => shade(z > 9 ? "9" : Math.floor(z) % 3 === 0 && z > 1 ? "4" : "5", lit(a))),
  ...rod([-14, 20, 0], [14, 20, 0], ["9", "8", "3"], 2), ...rod([0, 20, -14], [0, 20, 14], ["9", "8", "3"], 2),
  ...four(0, 0, () => []), ...[[-14, 0], [14, 0], [0, 14], [0, -14]].flatMap(([x, z]) => block(x - 2, x + 2, 18, 24, z - 2, z + 2, DIM)),
  ...cut(bare("weathervane", within(0, 26, 10, 16)), 3), ...carved(bare("weathervane", within(0, 26, 0, 10)), 2.5),
];
const pigeonperch = (): Strip[] => {
  const seed: Grain = (side, i, j, w, h, base) => (side === "top" ? (noise(Math.floor(i / 2), Math.floor(j / 2)) > 0.9 ? "7" : "8") : TOWN(side, i, j, w, h, base));
  return [
    shadow(-14, 14, -12, 14),
    ...block(-12, 12, 0, 3, -10, 10, DIM), ...block(-4, 4, 3, 18, -4, 4, DIM),
    ...[-1, 1].flatMap((k) => rod([k * 3, 8, 0], [k * 16, 18, 0], ["8", "4", "3"], 2)),
    ...block(-25, 25, 18, 22, -15, 15, seed), ...four(21, 11, post(2, 22, 42, DIM)),
    ...hip([27, 18], 41, [9, 3], 55, tiled),
    ...lowered(carved(bare("pigeonperch", within(0, 13, 0, 7), 0), 2.5), 1), ...lowered(carved(bare("pigeonperch", within(9, 18, 13, 22), 0), 2.5, 4), 1),
  ];
};
const tent = (): Strip[] => {
  const [W, H, Z0, Z1, CX] = [29, 45, -24, 17, -10];
  const end = (z: number, flip: boolean): Strip => {
    const [l, r] = flip ? [W, -W] : [-W, W];
    return quad([CX + l, 0, z], [CX + r, 0, z], [CX + r, H, z], [CX + l, H, z], W, H / 2, (i, j) => {
      const [u, k] = [Math.abs(i + 0.5 - W / 2) / (W / 2), (j + 0.5) / (H / 2)];
      if (u > 1 - k + 0.03) return null;
      if (flip) return j === 0 ? "2" : "4";
      if (u > 1 - k - 0.07) return "9";
      // the flaps, tied back, and a light on inside
      const gap = 0.5 * (1 - k / 0.74);
      return u < gap - 0.17 ? (k < 0.3 ? "9" : "6") : u < gap ? "3" : j === 0 ? "3" : i < W / 2 ? "5" : "8";
    });
  };
  const side = (k: 1 | -1): Strip[] => {
    const [a, b, c, d]: P[] = [[CX + k * W, 0, k * (Z1 - Z0) / 2 + (Z0 + Z1) / 2], [CX + k * W, 0, -k * (Z1 - Z0) / 2 + (Z0 + Z1) / 2], [CX, H, -k * (Z1 - Z0) / 2 + (Z0 + Z1) / 2], [CX, H, k * (Z1 - Z0) / 2 + (Z0 + Z1) / 2]];
    const base = k > 0 ? "4" : "8";
    const ink = (i: number, j: number) => (j === 0 ? "2" : j > 24 ? shade(base, 2) : i % 7 === 3 ? shade(base, -1) : base);
    return [quad(a, b, c, d, 20, 27, ink), quad(b, a, d, c, 20, 27, () => "1")];
  };
  return [
    shadow(CX - W - 2, CX + W + 2, Z0 - 2, Z1 + 3),
    ...side(1), ...side(-1), end(Z1, false), end(Z0, true), ...rod([CX, H, Z0 - 2], [CX, H, Z1 + 2], ["6", "9", "4"], 2),
    // a small fire
    shadow(22, 39, 4, 20),
    ...rod([23, 2, 9], [37, 3, 15], ["4", "3", "1"], 4), ...rod([23, 3, 15], [37, 2, 9], ["4", "3", "1"], 4),
    ...lowered(carved(bare("tent", within(31, 39, 12, 20), 0), 2.5, 12), 0),
  ];
};
const well = (): Strip[] => {
  const stones: SpunPaint = (a, z) => {
    const row = Math.floor(z / 2);
    const at = ((a / (2 * Math.PI)) * 16 + (row % 2) * 0.5) % 1;
    const base = noise(Math.floor((a / (2 * Math.PI)) * 16 + (row % 2) * 0.5), row) > 0.6 ? "9" : "5";
    return at < 0.09 || (z / 2) % 1 < 0.45 ? shade("3", Math.min(0, lit(a))) : shade(base, lit(a) - 1);
  };
  return [
    shadow(-26, 26, -24, 27),
    ...lathe([[24, 0], [24, 14]], stones), ...lathe([[26, 14], [26, 18], [18, 18]], (a, z) => (z > 8.9 ? "6" : shade("9", lit(a)))), ...lathe([[18, 18], [18, 6]], "1"), ...lathe([[18, 8], [0.1, 8]], (a, _z, r) => (Math.abs(r - 5) < 0.6 && Math.sin(a * 3) > 0 ? "4" : "2")),
    ...[-20, 20].flatMap((x) => post(2.5, 16, 42, DIM)(x, 0)),
    ...hip([29, 21], 41, [6, 3], 61, tiled),
    ...shifted(turnedAlong([[0.1, -20], [3.5, -20], [3.5, 20], [0.1, 20]], (x, up) => (Math.abs(x) < 8 && Math.floor(x + 20) % 2 ? "4" : up > 0.4 ? "9" : up > -0.4 ? "8" : "3")), 0, 34, 0),
    ...rod([20, 34, 0], [27, 34, 0], "6", 2), ...rod([26, 34, 0], [26, 27, 0], "6", 2), ...rod([26, 28, 0], [30, 28, 0], "9", 2.6),
    ...rod([0, 26, 0], [0, 33, 0], "6", 1.4), ...lathe([[4, 17], [5.5, 26], [0.1, 25.5]], (a, _z, r) => (r < 2.5 ? "2" : shade("5", lit(a))), 14),
  ];
};
const stonelantern = (): Strip[] => {
  const window: Grain = (side, i, j, w, h, base) => {
    if (side === "top" || side === "under") return TOWN(side, i, j, w, h, base);
    const [x, y] = [Math.floor(i / 2) - w / 4 + 0.5, Math.floor(j / 2)];
    if (Math.abs(x) > 3 || y < 1 || y > 5) return TOWN(side, i, j, w, h, base);
    return Math.abs(x) < 1 || y === 3 ? "4" : "7";
  };
  return [
    shadow(-17, 17, -16, 18),
    ...block(-15, 15, 0, 4, -15, 15, DIM), ...block(-11, 11, 4, 8, -11, 11), ...block(-6, 6, 8, 20, -6, 6), ...block(-15, 15, 20, 24, -15, 15),
    ...block(-12, 12, 24, 38, -12, 12, window), ...hip([22, 22], 38, [5, 5], 51, tiled), ...block(-4, 4, 51, 54, -4, 4), ...block(-2, 2, 54, 58, -2, 2),
  ];
};
const umbrellastand = (): Strip[] => {
  const rolled = (x: number, z: number, ink: string, lean: number): Strip[] => [
    ...shifted(lathe([[4.5, 18], [4.5, 30], [1.6, 40]], (a) => shade(ink, lit(a) + (Math.floor(a * 2.5) % 2 ? -1 : 0)), 12), x, 0, z),
    ...rod([x, 38, z], [x + lean * 2, 51, z], ["9", "9", "5"], 2), ...rod([x + lean * 2, 51, z], [x + lean * 6, 54, z], ["7", "6", "4"], 2.2), ...rod([x + lean * 6, 54, z], [x + lean * 8, 48, z], ["7", "6", "4"], 2.2),
  ];
  return [
    shadow(-21, 21, -14, 16),
    ...rolled(-10, 3, "4", -1), ...rolled(1, -3, "5", 1), ...rolled(11, 3, "3", 1),
    ...block(-19, 19, 0, 3, -13, 13, DIM), ...block(-17, 17, 3, 25, -11, 11, slats(4, true)), ...block(-19, 19, 14, 16, -13, 13, TOWN).slice(0, 4), ...[[-19, 19, 9, 13], [-19, 19, -13, -9], [-19, -15, -9, 9], [15, 19, -9, 9]].flatMap(([a, b, c, d]) => block(a, b, 24, 27, c, d)),
  ];
};
const catstatue = (): Strip[] => [
  shadow(-19, 19, -14, 16),
  ...block(-18, 18, 0, 3, -13, 13, DIM), ...block(-15, 15, 3, 13, -11, 11, face("catstatue", 3, 24)), ...block(-17, 17, 13, 16, -12, 12),
  // sat up straight, its paws together and its tail round one side
  ...shifted([
    ...lathe([[11, 16], [12, 20], [11, 27], [8, 34], [6.5, 37]], (a, z) => shade(noise(Math.floor(a * 3), Math.floor(z / 2)) > 0.8 ? "8" : "5", lit(a)), 16),
    ...lathe([[5, 34], [8.5, 37], [9, 41], [8, 45], [5, 48], [0.1, 49]], wrapped("catstatue", 8, "5", [17.5, 23]), 16),
    ...[-5.5, 5.5].flatMap((x) => shifted(hip([3.2, 2.4], 45, [0.4, 0.4], 53, (side) => ({ front: "9", left: "9", right: "4", back: "4" })[side]), x, 0, 0)),
    ...[-3.4, 3.4].flatMap((x) => shifted(lathe([[3, 16], [2.6, 18], [2.2, 30]], round("5"), 8), x, 0, 9.5)),
    ...rod([10, 18, -3], [13, 18, 4], ["9", "8", "3"], 3.6), ...rod([13, 18, 3], [8, 18, 11], ["9", "8", "3"], 3.4),
  ], -1, 0, -2),
];
const snow: SpunPaint = (a) => ({ "1": "7", "0": "7", "-2": "6", "-3": "9" })[String(lit(a))]!;
const snowman = (): Strip[] => [
  shadow(-20, 16, -15, 17),
  ...shifted([
    ...lathe([[9, 0], [14, 4], [16.5, 10], [16.5, 15], [14, 20], [9.5, 23], [9.5, 25]], snow),
    ...lathe([[10, 24], [11.5, 25], [11.5, 27], [10, 28]], (a) => shade("4", lit(a))), ...block(4, 8, 15, 25, 11, 15, (side) => (side === "front" ? "8" : "4")),
    ...lathe([[10, 28], [12, 32], [12, 36], [10, 41], [8, 43]], snow),
    ...lathe([[0.1, 42], [14, 42], [14, 44], [9, 44], [9, 47]], (a, _z, r) => (r > 6.9 ? "3" : shade("3", lit(a)))), ...lathe([[9.2, 46], [9.2, 48]], (a) => shade("9", lit(a))), ...lathe([[9, 48], [9, 57], [0.1, 57]], (a, z) => (z > 28.4 ? "4" : shade("3", lit(a)))),
    // coal for its eyes, its mouth and its buttons
    ...[-5, 4].flatMap((x) => block(x, x + 2, 36, 39, 8, 11.8, () => "1")),
    ...block(-3, 3, 29, 30.5, 6, 11.6, () => "2"), ...[-4, 4].flatMap((x) => block(x - 1, x + 1, 30.5, 32, 6, 11.4, () => "2")),
    ...[[8, 15.2], [14, 16.9], [20, 14.8]].flatMap(([y, z]) => block(-1.5, 1.5, y - 1.5, y + 1.5, z - 4, z, () => "1")),
    ...rod([0, 34, 11], [1, 33, 17], ["8", "4", "3"], 2.4),
  ], -3, 0, 0),
  // a broom one side, a twig the other
  ...rod([16, 0, 3], [16, 46, 3], ["8", "4", "3"], 2.4), ...lowered(cut(bare("snowman", within(17, 23, 3, 9)), 6, 3), 0), ...rod([8, 18, 3], [16, 22, 3], ["4", "3", "2"], 2),
  ...rod([-17, 18, 2], [-23, 26, 2], ["4", "3", "2"], 2), ...rod([-21, 23, 2], [-25, 22, 2], ["4", "3", "2"], 1.6),
];

/* ---------- lamps and water ---------- */

const lamp = (on: boolean): Strip[] => [
  ...lathe([[7, 0], [7, 3], [5, 4], [3.5, 8], [2.2, 10], [2.2, 32], [4.5, 33], [4.5, 35]], round("4"), 10),
  ...lathe([[6, 35], [7.5, 37], [7.5, 45], [6.5, 47]], (_a, z) => (on ? (z > 22.4 ? "6" : "7") : z > 22.4 ? "8" : "9"), 10),
  ...lathe([[0.1, 47], [9, 47], [8, 49], [4, 51], [1.5, 54], [0.1, 56]], round("8"), 10),
];
const lampSmall = (): Strip[] => [
  ...lathe([[5, 0], [5, 2], [3, 3], [1.9, 5], [1.9, 18], [3.5, 19]], round("4"), 8),
  ...lathe([[4, 19], [5, 20.5], [5, 26], [4.4, 27]], "7", 8), ...lathe([[0.1, 27], [6, 27], [5, 29], [1.5, 31], [0.1, 32]], round("8"), 8),
];
const fountain = (beat: number): Strip[] => {
  const arcs = Array.from({ length: 8 }, (_, n) => {
    const a = (n / 8) * 2 * Math.PI;
    const at = (k: number): P => { const r = 2 + 17 * k; return [Math.sin(a) * r, 47 + 10 * k - 47 * k * k, Math.cos(a) * r]; };
    return [0, 1, 2, 3, 4, 5, 6].flatMap((i) => ((i + beat + n) % 6 === 5 ? [] : rod(at(i / 7), at((i + 1) / 7), i < 2 ? "6" : "9", 1.2)));
  }).flat();
  return [
    shadow(-29, 29, -27, 30),
    ...lathe([[25, 0], [25, 3], [23, 4], [23, 9], [26, 10], [26, 13], [21, 13]], (a, z, r) => (z > 6.4 && r < 12.9 ? "6" : Math.floor((a / (2 * Math.PI)) * 24 + 24) % 3 === 0 && z > 1.5 && z < 5 ? shade("4", lit(a)) : shade("5", lit(a)))),
    ...lathe([[21, 13], [21, 9]], "3"),
    ...lathe([[21, 10], [0.1, 10]], (a, _z, r) => { const w = (r + beat * 1.2) % 3.6; return w < 1 ? (Math.sin(a * 5 + beat * 2) > -0.3 ? "9" : "5") : w < 2 ? "4" : "3"; }),
    ...lathe([[6, 10], [4, 13], [4, 24], [6, 26], [12, 29], [13, 31], [13, 33], [10, 33]], round("5")), ...lathe([[10, 32], [0.1, 32]], "9"),
    ...lathe([[2.6, 32], [2, 44], [2.8, 46], [0.1, 48]], (a, z) => (Math.floor(z * 1.5 - beat + a * 0.6 + 30) % 3 ? "7" : "9"), 10),
    ...arcs,
  ];
};

/* ---------- what grows ---------- */

/** dark to pale: no more than five of them to a clump */
const LEAVES = ["1", "2", "3", "4", "8", "5", "9"];
/** `value`: how pale all of it is, 2 to 4. Dark, middle and pale clumps lie over one another */
type Clump = [x: number, y: number, z: number, r: number, tall: number, value: number];
/** how much paler a dot is than its clump. A leaf is two dots by `deep`, with
 *  the dark of the gap to the right of it and under it, a row of them over the
 *  gaps of the row below. The same everywhere, one in five left out: more
 *  unlike than that is only noise */
const leafAt = (x: number, row: number, seed: number, deep: number): number => {
  const band = Math.floor(row / deep);
  const along = x + (band % 2) * 2;
  const on = noise(Math.floor(along / 4) * 3 + seed, band * 7) > 0.2;
  return !on ? 0 : along % 4 < 2 ? 1 : along % 4 === 2 ? -1 : 0;
};
/**
 * Leaves, a clump at a time, none the size of the next: solid, so that there is
 * no edge of a card to be seen from close by. Each is dark round the foot and
 * pale on the crown, and its edge is the tips of leaves. What is small has
 * small leaves, as it has on the map: `deep` is 1 there.
 */
const leaves = (clumps: Clump[], seed: number, deep = 2, n = 6): Strip[] => {
  const rings = [-0.9, -0.3, 0.55, 0.95];
  return clumps.flatMap(([x, y, z, r, tall, value], c) => {
    const turn = c * 1.3 + seed;
    const at = (k: number, i: number): P => {
      const a = (k / n) * 2 * Math.PI + turn + (i % 2) * 0.2;
      const tip = (k + i) % 2;
      const by = r * [0.25, 1, 0.84, 0.2][i] * (tip ? 1.1 + 0.05 * (2 - deep) * 2 : 0.84 - 0.06 * (2 - deep));
      return half([x + Math.sin(a) * by, Math.max(0, y + rings[i] * tall - (tip && i > 0 && i < 3 ? tall * 0.16 : 0)), z + Math.cos(a) * by]);
    };
    return rings.slice(1).map((top, i): Strip => {
      // as many dots round as there is room for there, and a whole number of leaves
      const mean = i === 1 ? 0.95 : 0.6;
      const w = Math.max(4, Math.round((Math.PI * r * mean) / 4) * 4);
      const h = Math.max(2, Math.round(Math.hypot((top - rings[i]) * tall, i === 1 ? 0 : r * 0.7) / 2));
      const zone = [-1, 0, 1][i];
      return {
        posts: Array.from({ length: n + 1 }, (_, k): [P, P] => [at(k, i), at(k, i + 1)]), w, h,
        ink: (s, k) => {
          const [px, row] = [Math.floor(s * w), Math.floor(k * h)];
          const leaf = leafAt(px, row + i * 2, seed + c * 11 + i, deep);
          return LEAVES[Math.min(6, Math.max(0, value + zone + leaf))];
        },
      };
    });
  });
};
/** a fir, one skirt of it over another. Each is dark where the next one hangs
 *  over it and pale at its tips, and its edge goes in and out */
const fir = (skirts: [r: number, y0: number, y1: number][], seed: number): Strip[] => {
  const n = 14;
  return skirts.flatMap(([r, y0, y1], c): Strip[] => {
    const at = (k: number, out: number, y: number): P => {
      const a = (k / n) * 2 * Math.PI + c * 0.5 + seed;
      const point = k % 2 ? 0.76 : 1;
      return half([Math.sin(a) * out * point, y + (k % 2 ? 1.8 : 0), Math.cos(a) * out * point]);
    };
    const [w, h] = [Math.round(Math.PI * r * 0.8), Math.max(2, Math.round((y1 - y0) / 2))];
    const posts = (from: [number, number], to: [number, number]) => Array.from({ length: n + 1 }, (_, k): [P, P] => [at(k, ...from), at(k, ...to)]);
    const last = c === skirts.length - 1;
    return [
      { posts: posts([0.1, y0 + 3], [r, y0]), w: 1, h: 1, ink: () => "1" },
      { posts: posts([r, y0], [0.1, y1]), w, h, ink: (s, k) => {
        const [x, row] = [Math.floor(s * w), Math.floor(k * h)];
        const zone = last ? (k > 0.55 ? 1 : 0) : k > 0.5 ? -1 : k < 0.22 ? 1 : 0;
        // needles lie down the slope, two dots of each
        const gap = (x + Math.floor(row / 2)) % 3 === 2;
        return LEAVES[Math.min(5, Math.max(1, 3 + zone - (gap ? 1 : 0)))];
      } },
    ];
  });
};
/** clumps all over a ball, as far up it as each row of them says: dark ones
 *  under, pale ones on top, big and small by turns */
const ball = ([x, y, z]: P, out: number, tall: number, r: number, rows: [many: number, up: number, value: number][]): Clump[] =>
  rows.flatMap(([many, up, value], row) => Array.from({ length: many }, (_, k): Clump => {
    const a = ((k + row * 0.5) / many) * 2 * Math.PI + row * 0.7;
    const big = r * [1.1, 0.88, 1][(k + row) % 3];
    const flat = Math.sqrt(1 - up * up) * out;
    return [x + Math.sin(a) * flat, y + up * tall + (noise(k, row) - 0.5) * r * 0.5, z + Math.cos(a) * flat, big, big * 0.9, value];
  }));
const trunk = (r: number, tall: number): Strip[] => lathe([[r * 1.5, 0], [r, 3], [r * 0.85, tall]], (a, z) => shade(noise(Math.floor(a * 2), Math.floor(z / 2)) > 0.6 ? "4" : "8", Math.floor(lit(a) / 2)), 7);

/** the light on a stone comes down from one side */
const SUN: P = [0.42, 0.8, 0.43];
const ROCK = ["2", "3", "4", "8", "5", "9", "6"];
/**
 * A stone: split into a few flat sides with hard edges, one ink to a side by
 * how it lies to the light. The edge the light falls on is drawn in, and there
 * is a crack or two and no more. `cap`: how far it is cut off on top, and which way that leans.
 */
const stone = (x: number, y: number, z: number, r: number, tall: number, seed: number, cap: P, n = 6): Strip[] => {
  const out = (k: number, i: number) => r * [0.98, 1, 0.56][i] * (0.8 + 0.4 * noise((k % n) + seed * 3.1, seed + (i > 1 ? 2 : 0)));
  const at = (k: number, i: number): P => {
    const a = ((k + (i > 1 ? 0.3 : 0)) / n) * 2 * Math.PI + seed;
    const [sx, sz] = [Math.sin(a) * out(k, i), Math.cos(a) * out(k, i)];
    return half(i > 1 ? [x + cap[0] + sx, y + tall + cap[1] * (sx / r), z + cap[2] + sz] : [x + sx, y + tall * (i ? 0.3 + 0.22 * noise((k % n) + seed, 9) : 0), z + sz]);
  };
  const top: P = half([x + cap[0], y + tall, z + cap[2]]);
  const tone = (a: P, b: P, c: P): number => {
    const [u, v] = [[b[0] - a[0], b[1] - a[1], b[2] - a[2]], [c[0] - a[0], c[1] - a[1], c[2] - a[2]]];
    const m = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const l = (m[0] * SUN[0] + m[1] * SUN[1] + m[2] * SUN[2]) / (Math.hypot(...m) || 1);
    return Math.round(2.3 + 2.4 * l);
  };
  const pick = (v: number) => ROCK[Math.min(6, Math.max(0, v))];
  return Array.from({ length: n }, (_, k) => [0, 1, 2].map((i): Strip => {
    const [a, b] = [at(k, i), at(k + 1, i)];
    const [d, c] = i === 2 ? [top, top] : [at(k, i + 1), at(k + 1, i + 1)];
    const v = tone(a, b, i === 2 ? top : c);
    const [w, h] = [Math.max(2, Math.round(Math.hypot(b[0] - a[0], b[2] - a[2]))), Math.max(2, Math.round(Math.hypot(d[0] - a[0], d[1] - a[1], d[2] - a[2])))];
    const cracked = i === 1 && k % 3 === Math.floor(seed) % 3;
    return {
      posts: [[a, d], [b, c]], w, h,
      ink: (s, t) => {
        const [px, row] = [Math.floor(s * w), Math.floor(t * h)];
        if (i === 1 && row === h - 1 && v >= 3) return pick(v + 1);
        if (i === 0 && row === 0) return pick(v - 1);
        if (cracked && row === Math.floor(h / 2) && px > 0 && px < w - 1) return pick(v - 1);
        return pick(v);
      },
    };
  })).flat();
};

const GROWN: Record<string, () => Strip[]> = {
  tree_round: () => [shadow(-16, 16, -15, 17), ...trunk(5, 28), ...leaves(ball([0, 38, 0], 10.5, 11, 11.6, [[4, -0.45, 1], [3, 0.3, 2], [1, 1, 3]]), 1)],
  tree_pine: () => [shadow(-13, 13, -12, 14), ...trunk(4, 16), ...fir([[17, 10, 30], [14.5, 20, 40], [11.5, 31, 50], [8, 42, 62]], 0.2)],
  tree_slim: () => [shadow(-10, 10, -9, 11), ...trunk(4, 20), ...leaves(ball([0, 36, 0], 3.6, 17, 8.2, [[3, -0.66, 1], [2, -0.1, 2], [2, 0.4, 2], [1, 0.95, 3]]), 2)],
  plant_shrub: () => leaves(ball([0, 6, 0], 10.5, 9, 8.6, [[5, 0.05, 2], [2, 0.8, 3]]), 3, 1),
  plant_low: () => leaves(ball([0, 4, 0], 10, 5.5, 7.2, [[5, 0, 2], [2, 0.85, 3]]), 4, 1),
  plant_sapling: () => [...trunk(2.4, 16), ...leaves(ball([0, 22, 0], 6, 6, 6.6, [[4, -0.3, 2], [3, 0.7, 3]]), 5, 1)],
  plant_pine: () => [...trunk(2.4, 9), ...fir([[11, 5, 18], [8.5, 12, 25], [5.5, 20, 33]], 0.6)],
  plant_flowers: () => [
    // about as many as on the map, and each by itself, as they are there
    ...leaves(ball([0, 4, 0], 10, 5.5, 7.8, [[4, 0, 2], [1, 1, 2]]), 6, 1),
    ...([[1, 0.9, 14.8], [3, 8.5, 11.8], [3, 13.6, 6.4]] as const).flatMap(([many, out, y], row) => Array.from({ length: many }, (_, k) => {
      const a = ((k + row * 0.5) / many) * 2 * Math.PI + 0.3;
      return shifted(lathe([[2.3, -0.6], [2.6, 2.4], [0.1, 3.5]], (_way, up) => (up < 0.3 ? "9" : "7"), 4), Math.sin(a) * out, y - (k % 2) * 1.6, Math.cos(a) * out);
    })).flat(),
  ],
  plant_stones: () => lowered([...stone(-3, 0, 0, 10.5, 15, 5, [1.5, 2.4, -1]), ...stone(9, 0, 4, 6.5, 8, 11, [-0.8, -1.5, 0.5], 5)], -0.5),
};
const planter = (): Strip[] => [
  shadow(-13, 13, -12, 14),
  ...lathe([[7, 0], [8.5, 1], [12, 8], [13, 10], [13, 12], [10.5, 12]], (a, z, r) => (r < 6.4 && z > 5.9 ? "6" : shade("5", lit(a))), 18),
  ...leaves(ball([0, 14, 0], 4.6, 4, 6.2, [[3, 0, 2], [1, 1, 3]]), 7, 1),
];

/* ---------- your cat's yard ---------- */

const petSign = (): Strip[] => [
  ...block(-2, 2, 0, 11, -2, 2, DIM), ...block(-12, 12, 10, 32, -2, 2, face("pet_sign", 1, 11, -1, (side, i, j, w, h, base) => (side === "back" ? face("pet_sign", 1, 11)("front", i, j, w, h, base) : TOWN(side, i, j, w, h, base)))),
];
const petPost = (): Strip[] => [
  shadow(-16, 16, -12, 14),
  ...block(-15, 15, 0, 7, -12, 12), ...shifted(lathe([[5.5, 7], [5.5, 48]], (a, z) => shade(Math.floor(z) % 2 ? "9" : "6", lit(a) - 1), 14), -3, 0, 0), ...block(-15, 15, 48, 54, -10, 10),
  ...rod([12, 34, 7], [12, 48, 7], "6", 1.2), ...block(10, 14, 29, 34, 5, 9, IRON),
];
const petBowl = (): Strip[] => [
  ...lathe([[9, 0], [12, 5], [13, 6], [13, 8], [10, 8]], (a, z, r) => (r < 6.4 && z > 3.9 ? "6" : shade("5", lit(a))), 18), ...lathe([[10.5, 7], [0.1, 9]], (a, _z, r) => (noise(Math.floor(a * 3), Math.floor(r)) > 0.5 ? "4" : "3"), 18),
];

export const FURNITURE: Record<string, () => Strip[]> = Object.fromEntries(Object.entries({
  ...Object.fromEntries(Object.entries({
    vending, phonebooth, newsbox, bookbox, milkbox, signpost, busstop, foodcart, flowerbed, postbox, hydrant, streetclock, waterpump, gramophone,
    telescope, weathervane, pigeonperch, tent, well, stonelantern, umbrellastand, catstatue, snowman,
  }).map(([id, make]) => [`orn_${id}`, make])),
  lamp: () => lamp(true), lamp_dim: () => lamp(false), lamp_small: lampSmall,
  fountain_a: () => fountain(0), fountain_b: () => fountain(1), fountain_c: () => fountain(2),
  planter, ...GROWN, pet_sign: petSign, pet_post: petPost, pet_bowl: petBowl,
}).map(([name, make]) => [name, () => plain(make())]));

/** a post of your cat's fence, and the two rails to the next one along x */
export const fence = (long: number, on: boolean): Strip[] => plain([
  ...block(-3, 3, 0, 20, -3, 3), ...(on ? [...block(3, long - 3, 14, 17, -1, 1, DIM), ...block(3, long - 3, 6, 9, -1, 1, DIM)] : []),
]);
