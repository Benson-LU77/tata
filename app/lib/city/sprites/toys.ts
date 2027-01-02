/**
 * Three things from the depot you can play with: the swings, the slide and the
 * piano. What each looks like with you on it, and where on it you are.
 *
 * They are drawn from one side and always show it, so a place on one is so far
 * across its drawing and so far up, in drawn pixels.
 */

import { shade } from "./fine";

export type Toy = "swing" | "slide" | "piano";
export const TOYS: readonly string[] = ["swing", "slide", "piano"] satisfies Toy[];
export const isToy = (id: string | undefined): id is Toy => id !== undefined && TOYS.includes(id);

/** where you get on, across the drawing, and how far this side of it */
export const TOY_FOOT: Record<Toy, { across: number; near: number }> = {
  swing: { across: -4, near: 0.9 }, slide: { across: -9, near: 0.8 }, piano: { across: -4, near: 1 },
};
/** and where your cat sits to watch */
export const TOY_CAT: Record<Toy, { across: number; up: number }> = {
  swing: { across: -28, up: -2 }, slide: { across: -22, up: -2 }, piano: { across: 19, up: -4 },
};

/* ---------- the swings ---------- */

const REACH = 7;
const SWING_SECONDS = 2;
/** how far out you are, left and right of the middle, and how high that is.
 *  It takes a few pushes to get going, and it dies down before you get off */
export function swingAt(age: number, left = Infinity): { dx: number; up: number; pose: 0 | 1 | 2 } {
  const push = Math.max(0, Math.min(1, age / 4, left / 3));
  const a = Math.sin((age / SWING_SECONDS) * 2 * Math.PI) * push;
  return { dx: Math.round(REACH * a) || 0, up: Math.round(4 * a * a), pose: a > 0.35 ? 2 : a > -0.35 ? 1 : 0 };
}
export const swingName = (dx: number) => `orn_swing_${dx + REACH}`;
/** where you sit: the bottom of the drawing of you, legs and all */
export const swingSeat = (s: { dx: number; up: number; pose: number }) => ({ across: s.dx - 4, up: 6 + s.up - LEGS[s.pose] });
/** rows of leg below the seat: tucked in, hanging, stretched out */
const LEGS = [3, 3, 2];

/* ---------- the slide ---------- */

const CLIMB = 1.9;
const PEEK = 0.7;
const DOWN = 0.85;
const LAND = 0.9;
const BACK = 1.2;
const LAP = CLIMB + PEEK + DOWN + LAND + BACK;
/** twice round, and a moment longer at the bottom instead of the walk back */
export const SLIDE_SECONDS = LAP * 2;
export type OnSlide = {
  pose: "climb" | "peek" | "down" | "land" | "back";
  across: number; up: number;
  /** how far through that, 0 to 1 */
  k: number;
  /** the last time down, and done */
  last: boolean;
};
export function slideAt(age: number): OnSlide {
  const lap = Math.min(1, Math.floor(Math.max(0, age) / LAP));
  let s = Math.max(0, age) - lap * LAP;
  const at = (pose: OnSlide["pose"], across: number, up: number, k = 0): OnSlide => ({ pose, across, up, k, last: lap === 1 });
  if (s < CLIMB) return at("climb", -9, Math.round((16 * s) / CLIMB), s / CLIMB);
  s -= CLIMB;
  if (s < PEEK) return at("peek", -5, 15);
  s -= PEEK;
  if (s < DOWN) {
    // slow over the edge, and then it goes
    const k = (s / DOWN) * 0.4 + (s / DOWN) ** 2 * 0.6;
    return at("down", Math.round(-3 + 17 * k), Math.round(11 - 12 * k), k);
  }
  s -= DOWN;
  if (s < LAND || lap === 1) return at("land", 18, -1, Math.min(1, s / LAND));
  s -= LAND;
  const k = Math.min(1, s / BACK);
  return at("back", Math.round(18 - 27 * k), Math.round(-1 - 2 * Math.sin(k * Math.PI)), k);
}

/* ---------- the piano ---------- */

const BEAT = 0.36;
/** a tune of our own, going round: steps up a five-note scale, and rests */
const TUNE = [
  0, 2, 4, null, 3, 2, 4, null, 5, 4, 2, 3, 1, null, null, null,
  0, 2, 4, null, 5, 7, 6, null, 5, 3, 4, 2, 0, null, null, null,
] as const;
export const tuneBeat = (age: number) => Math.floor(age / BEAT);
/** the key that goes down on this beat, as so many semitones above the lowest */
export function keyAt(beat: number): number | null {
  const step = beat < 0 ? null : TUNE[beat % TUNE.length];
  return step === null ? null : [0, 2, 4, 7, 9][step % 5] + 12 * Math.floor(step / 5);
}
/** the notes in the air: which drawing, and where */
export function notesAt(age: number): { name: string; across: number; up: number }[] {
  const FROM = [-18, 11, -12, 15];
  return FROM.flatMap((from, k) => {
    const n = age / 3 - k / FROM.length;
    const a = n - Math.floor(n);
    if (n < 0 || a > 0.8) return [];
    return [{ name: `note_${k % 2}`, across: from + Math.round(2 * Math.sin(a * 6 + k)), up: 16 + Math.round(15 * a) }];
  });
}
/** on the stool, which stands a little this side of the piano */
export const PIANO_SEAT = { across: -4, up: 1 };
export const STOOL_AT = { across: -4, up: -5 };

/* ---------- the drawings ---------- */

/** one drawing laid over another */
export const put = (grid: string[][], rows: string[], x: number, y: number) =>
  rows.forEach((r, j) => [...r].forEach((c, i) => {
    if (c !== "." && grid[y + j]?.[x + i] !== undefined) grid[y + j][x + i] = c;
  }));
export const text = (grid: string[][]) => grid.map((r) => r.join(""));

/** what a row is mostly drawn in: whatever you have on your legs, or your feet */
export const inkOf = (row: string) => {
  const inks = [...row].filter((c) => c !== "." && c !== "0");
  return [...new Set(inks)].sort((a, b) => inks.filter((c) => c === b).length - inks.filter((c) => c === a).length)[0] ?? "3";
};

/** the swings with the left seat out at every place it gets to, and the piano
 *  with its stool pulled up: cut from the ones that stand there idle */
export function toyFrames(idle: Record<string, string[]>): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  const swing = idle.orn_swing;
  const frame = swing.map((r, j) => (j < 4 ? r : [...r].map((c, i) => (i >= 10 && i < (j < 9 ? 24 : 25) ? "." : c)).join("")));
  const chain = (grid: string[][], x0: number, y0: number, x1: number, y1: number) => {
    for (let y = y0; y <= y1; y += 1) {
      const x = Math.round(x0 + ((x1 - x0) * (y - y0)) / Math.max(1, y1 - y0));
      for (const side of [-1, 1]) if (grid[y][x + side] === ".") grid[y][x + side] = "0";
      grid[y][x] = (y - y0) % 2 ? "6" : "8";
    }
  };
  for (let dx = -REACH; dx <= REACH; dx += 1) {
    const grid = swing.map((r) => [...r].map(() => "."));
    for (const e of [-3, 3]) chain(grid, 22 + e, 3, 22 + e, 14);
    put(grid, ["0777777770", "0555555550", "0000000000"], 17, 14);
    const seat = 17 - Math.round(4 * (dx / REACH) ** 2);
    for (const e of [-3, 4]) chain(grid, 13 + e, 3, 13 + e + dx, seat);
    put(grid, ["077777770", "055555550", "000000000"], 13 + dx - 4, seat);
    put(grid, frame, 0, 0);
    out[swingName(dx)] = text(grid);
  }
  out.orn_piano_open = idle.orn_piano.map((r, j) => r.slice(0, j < 18 ? 26 : 25).padEnd(r.length, "."));
  out.piano_stool = [
    "00000000000000",
    "07777777777770",
    "09999999999990",
    "03000000000030",
    "040........040",
    "040........040",
    "000........000",
  ];
  // what your feet kick up at the bottom of the slide
  out.dust_0 = ["..99...99..", ".9669.9669.", "..99...99.."];
  out.dust_1 = [".99.......99.", "9669.999.9669", ".99.99699.99."];
  out.dust_2 = ["..8.........8..", ".9.8..8.8..8.9.", "8..9.8...8.9..8"];
  out.note_0 = ["...000.", "...0770", "...0700", "...070.", ".00070.", "077770.", "077770.", ".0000.."];
  out.note_1 = ["..000", "..070", "..070", "..070", ".0070", "07770", "07770", ".000."];
  return out;
}

/** you on each of them, cut from your own frames like the rest of an outing */
export function toyPoses(you: Record<string, string[]>): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  const side = you.you_E_i;
  const L = inkOf(side[20]);
  const S = inkOf(side[22]);
  const legs = [
    [0, [`0${L}${L}${L}0.`, `0${L}${L}${L}0.`, `0${S}${S}00.`]],
    [3, [`0${L}${L}${L}0.`, `.0${L}${L}${L}0`, `.0${S}${S}${S}0`]],
    [4, [`0${L}${L}${L}${L}${L}0${S}0`, `0${L}${L}${L}${L}${L}${S}${S}0`, "000000000"]],
  ] as const;
  legs.forEach(([x, rows], pose) => {
    const top = (pose === 2 ? you.you_E_a : side).slice(0, 17);
    const wide = 10;
    const grid = [...top.map((r) => ".".repeat(wide) + r + ".".repeat(wide)), ...Array(LEGS[pose]).fill(".".repeat(side[0].length + wide * 2))].map((r) => [...r]);
    put(grid, [...rows], wide + 5 + x, grid.length - rows.length);
    out[`hero_swing_${pose}`] = text(grid);
  });
  const down = you.you_E_a;
  out.hero_slide = [...down.slice(0, 17), ...down.slice(19)];
  // hands on the keys, one and then the other
  for (const hand of [0, 1]) {
    const grid = you.you_N_i.slice(0, 18).map((r) => [...r]);
    const w = grid[0].length;
    for (const h of [0, 1]) {
      const y = 12 - (h === hand ? 1 : 0);
      ["00", "06", "06"].forEach((r, j) => [...r].forEach((c, i) => { grid[y + j][h ? w - 1 - i : i] = c; }));
    }
    out[`hero_piano_${hand}`] = text(grid);
  }
  return { ...out, ...atTheKeys(you, L, S), ...inTheStreet(you, L, S) };
}

/** in the street you sit up to it: your arms out to either side along the keys,
 *  and one hand lifted, then the other. Seen from behind, and from the side */
function atTheKeys(you: Record<string, string[]>, L: string, S: string): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  const sleeve = inkOf(you.you_E_i[16].slice(5, 9));
  const [t, c, s] = [shade(sleeve, 1), sleeve, shade(sleeve, -1)];
  const room = 0;
  const wide = 10;
  for (const hand of [0, 1]) {
    // upper arms by your sides, elbows a little out; only the hands show past
    // you, at the height of the keys
    const back = you.you_N_i.slice(0, 20).map((r, j) =>
      [...(".".repeat(room) + (j < 16 ? r : [...r].map((ch, i) => (i < 4 || i > 11 ? "." : (i === 4 || i === 11) && ch !== "." ? "0" : ch)).join("")) + ".".repeat(room))]);
    for (const side of [0, 1]) {
      const [a, b] = side ? [c, s] : [t, c];
      const arm = ["000..", `0960${b}`, `066${a}${b}`, `.0${a}${b}0`, "..00."];
      put(back, side ? arm.map((r) => [...r].reverse().join("")) : arm, side ? back[0].length - 5 : 0, side === hand ? 13 : 14);
    }
    out[`hero_keys_N_${hand}`] = text(back);
    const flank = [...you.you_E_i.slice(0, 19), ...Array(5).fill(".".repeat(you.you_E_i[0].length))]
      .map((r, j) => [...(".".repeat(wide) + (j > 16 ? r.replace(/[69]/g, c) : r) + ".".repeat(wide))]);
    put(flank, [`0${L}${L}${L}${L}${L}${L}0.`, `0${L}${L}${L}${L}${L}${L}0.`, `.0000${L}${L}0.`, `....0${L}${L}0.`, `....0${S}${S}${S}0`], wide + 4, 19);
    put(flank, ["......000.", `${t}${t}${t}${t}${t}${t}960`, `${c}${c}${c}${c}${c}${c}660`, "00000000."], wide + 6, 14 - hand);
    out[`hero_keys_E_${hand}`] = text(flank);
  }
  return out;
}

/** and the rest of what you do down there: up a ladder hand over hand, astride
 *  a wooden horse, and on a bicycle, whose arms and legs are put on apart */
function inTheStreet(you: Record<string, string[]>, L: string, S: string): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  const sleeve = inkOf(you.you_E_i[16].slice(5, 9));
  const [t, c, s] = [shade(sleeve, 1), sleeve, shade(sleeve, -1)];
  const noHands = (r: string, j: number) => (j > 15 ? r.replace(/[69]/g, c) : r);
  const trim = (r: string, j: number) => (j < 15 ? r : [...r].map((ch, i) => (i < 3 || i > 12 ? "." : (i === 3 || i === 12) && ch !== "." ? "0" : ch)).join(""));
  ["a", "b"].forEach((step, hand) => {
    const back = you[`you_N_${step}`].map((r, j) => [...(j < 20 ? trim(r, j) : r)]);
    for (const side of [0, 1]) {
      const [a, b] = side ? [c, s] : [t, c];
      const arm = ["000", "096", "066", `0${a}${b}`, `0${a}${b}`, `0${a}${b}`];
      put(back, side ? arm.map((r) => [...r].reverse().join("")) : arm, side ? back[0].length - 3 : 0, side === hand ? 9 : 11);
    }
    out[`hero_climb_N_${hand}`] = text(back);
    const flank = you[`you_E_${step}`].map((r, j) => [...(noHands(r, j) + "....")]);
    // one arm up to the next rung; the other is behind it
    put(flank, hand ? ["....000", "...0960", `..0${t}660`, `.0${t}${c}00.`, `.0${c}${c}0..`, ".000..."] : ["...000.", `.0${t}${t}960`, `0${c}${c}${c}660`, "000000."], 8, hand ? 11 : 14);
    out[`hero_climb_E_${hand}`] = text(flank);
  });
  const torso = (dir: "N" | "S" | "E") => you[`you_${dir}_i`].slice(0, 18).map((r, j) => (dir === "E" ? noHands(r, j) : trim(r, j)));
  for (const dir of ["N", "S", "E"] as const) out[`hero_bike_${dir}`] = torso(dir);
  // on a swing, from the side: a hand on the chain, and your feet out before
  // you on the way up, under you on the way back
  [
    [`0${L}${L}${L}${L}0..`, `0${L}${L}${L}${L}0..`, `0${L}${L}000..`, `0${S}${S}${S}0...`, "00000..."],
    [`0${L}${L}${L}${L}${L}0..`, `0${L}${L}${L}${L}${L}0..`, `.000${L}${L}0..`, `...0${S}${S}${S}0.`, "...00000."],
    [`0${L}${L}${L}${L}${L}${L}${S}0`, `0${L}${L}${L}${L}${L}${L}${S}${S}0`, "0000000000", "..........", ".........."],
  ].forEach((legs, pose) => {
    const g = [...torso("E"), ...Array<string>(5).fill(".".repeat(16))].map((r) => [..."....", ...r, ..."...."]);
    put(g, legs, 7, 18);
    put(g, ["...000", "..0960", `.0${t}660`, `0${t}${c}00.`, `0${c}${c}0..`, ".000..."], 9, 13);
    out[`hero_swung_${pose}`] = text(g);
  });
  // astride: a leg down each side of it, both hands on the pole before you
  const E = [...torso("E"), ...Array<string>(5).fill(".".repeat(you.you_E_i[0].length))].map((r) => [...r, ..."...."]);
  put(E, [`0${L}${L}${L}0`, `.0${L}${L}0`, `.0${L}${L}0`, `.0${S}${S}0`, "..000"], 6, 18);
  put(E, ["....000.", `${t}${t}${t}${t}960`, `${c}${c}${c}${c}660`, "0000000."], 8, 13);
  out.hero_ride_E = text(E);
  for (const dir of ["N", "S"] as const) {
    const g = [...torso(dir), ...Array<string>(5).fill(".".repeat(16))].map((r) => [...r]);
    put(g, [`0${L}${L}0......0${L}${L}0`, `0${L}0........0${L}0`, `0${L}0........0${L}0`, `0${S}0........0${S}0`, "000........000"], 1, 18);
    if (dir === "S") put(g, ["..0000..", "00966900", `${t}${c}6666${c}${s}`, "00000000"], 4, 14);
    out[`hero_ride_${dir}`] = text(g);
  }
  return out;
}
