/**
 * The bicycle, and you on it. Worked out once in the round, so it is the same
 * bicycle whichever way it goes. With you on it, it is one drawing: it stays
 * grey and you stay amber, so your inks are written out on the amber ramp and
 * the shader leaves both alone.
 */
import { inkOf, put, text } from "./toys";

/** across, towards you, away, and the two ways a street slants */
export type Dir = "E" | "S" | "N" | "SE" | "NE";
/** drawings to one turn of the pedals */
export const RIDE_FRAMES: Record<Dir, number> = { E: 12, S: 4, N: 4, SE: 12, NE: 12 };
/** how far one turn of them takes you */
const TURN = 3.6;
/** how much higher you sit than you stand */
export const SADDLE = 3;
export const RIDE_ROWS = 27;

export const rideFrame = (dir: Dir, rode: number): string =>
  `ride_${dir}_${Math.floor((rode / TURN) * RIDE_FRAMES[dir] + 1e-6) % RIDE_FRAMES[dir]}`;

const WAYS: Dir[] = ["S", "SE", "E", "NE", "N", "NE", "E", "SE"];
/** the drawing for a heading, counted from straight towards the camera */
export function headed(rel: number): { dir: Dir; mirror: 0 | 1 } {
  const i = ((Math.round(rel / (Math.PI / 4)) % 8) + 8) % 8;
  return { dir: WAYS[i], mirror: i > 4 ? 1 : 0 };
}

/** the slanted ones reach below the spot they stand on, by the nearer wheel */
const SLANT_FOOT = 3;
export const rideFoot = (dir: Dir) => (dir === "SE" || dir === "NE" ? SLANT_FOOT : 0);

const amber = (rows: string[]) => rows.map((r) => r.replace(/[0-9]/g, (c) => "abcdefghij"[Number(c)]));

const W = 25;
/** rows of you above the bend of your legs, and how high that is */
const BODY = 19;
const HIP = 7;

/** a wheel seen from a slant, coming down the street; going up it is the other
 *  way round */
const RIM = [
  "..99....",
  ".9..9...",
  "9....9..",
  "9.....9.",
  "9.....9.",
  "9......9",
  "9......9",
  ".5.....5",
  ".5.....5",
  "..5....5",
  "...5..5.",
  "....55..",
];
/** mudguards, over the back wheel and over the front one */
const GUARD = ["..666...", ".6...6..", "6......."];
const BASKET_DOWN = [
  "...99..",
  ".99339.",
  "9333339",
  "5993399",
  "4549948",
  "5455884",
  ".45484.",
];
const BASKET_UP = [
  "..999...",
  "99333999",
  "59993339",
  "45459995",
  "54545484",
];

type Dot = (x: number, y: number, ink: string) => void;
const draw = (h: number, paint: (dot: Dot) => void): string[][] => {
  const g = sheet(W, h);
  paint((x, y, ink) => { if (g[y]?.[x] !== undefined && ink !== ".") g[y][x] = ink; });
  return g;
};
const line = (dot: Dot, [x0, y0]: number[], [x1, y1]: number[], ink: string) => {
  const n = Math.max(1, Math.abs(x1 - x0), Math.abs(y1 - y0));
  for (let k = 0; k <= n; k += 1) dot(Math.round(x0 + ((x1 - x0) * k) / n), Math.round(y0 + ((y1 - y0) * k) / n), ink);
};
/** with a dark line round it, so it stands clear of whatever is behind */
const lined = (g: string[][]) => g.map((r, y) => r.map((ch, x) =>
  (ch === "." && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([i, k]) => !".0".includes(g[y + k]?.[x + i] ?? ".")) ? "0" : ch)).join(""));

/** the parts of it along a slanted street, with its wheels turned so far */
function parts(up: boolean, h: number, ground: number, roll: number) {
  /** where on the sheet: so far ahead of the middle, and so high */
  const at = (ahead: number, z: number) => [12 + ahead * Math.SQRT1_2, ground + (up ? -1 : 1) * ahead * 0.41 - z];
  const flip = (rows: string[]) => (up ? rows.map((r) => [...r].reverse().join("")) : rows);
  const stamp = (dot: Dot, rows: string[], x: number, y: number) => rows.forEach((r, j) => [...r].forEach((c, i) => dot(x + i, y + j, c)));
  const wheel = (hub: number, guard: boolean) => lined(draw(h, (dot) => {
    const [x, y] = at(hub, 5.5).map(Math.round);
    const rim = flip(RIM);
    rim.forEach((r, j) => {
      const [a, b] = [r.search(/[59]/), r.length - 1 - [...r].reverse().join("").search(/[59]/)];
      for (let i = a; i <= b; i += 1) dot(x - 4 + i, y - 6 + j, "2"); // the street, through it
    });
    // two spokes right across, and no more than that: they have to be seen to turn
    for (const a of [roll, roll + Math.PI / 2]) {
      const [i, k] = [Math.cos(a) * 3, (up ? -1 : 1) * Math.cos(a) * 1.8 - Math.sin(a) * 4.4];
      line(dot, [x - 0.5 - i, y - 0.5 - k], [x - 0.5 + i, y - 0.5 + k], "4");
    }
    stamp(dot, rim, x - 4, y - 6);
    for (const i of [-1, 0]) dot(x + i, y - 1, "7");
    if (guard) stamp(dot, flip(GUARD), x - 4, y - 7);
  }));
  const frame = lined(draw(h, (dot) => {
    line(dot, at(-7, 5.5), at(-0.5, 4.2), "6");
    line(dot, at(-7, 5.5), at(-3, 9.5), "6");
    line(dot, at(-3, 10.5), at(-0.5, 4.2), "6");
    line(dot, at(-0.5, 4.2), at(4.6, 9), "6");
    line(dot, at(-3, 9.6), at(4.6, 10), "7");
  }));
  const fork = lined(draw(h, (dot) => line(dot, at(7, 5.5), at(4.4, 12.5), "7")));
  // all of it on the way down; going up, the end that shows beside you
  const bars = lined(draw(h, (dot) => {
    if (up) stamp(dot, ["77....", "..777.", ".....4"], 15, 11);
    else stamp(dot, ["......4", "....77.", "..77...", "77.....", "4......"], 11, 12);
  }));
  const basket = lined(draw(h, (dot) => {
    if (up) return stamp(dot, BASKET_UP, 16, 7);
    stamp(dot, BASKET_DOWN, 14, 15);
    // a lamp under it, for the way down
    stamp(dot, ["77", "79"], 17, 22);
  }));
  /** the light at the back */
  const tail = lined(draw(h, (dot) => { const [x, y] = at(-9.4, 9.4).map(Math.round); stamp(dot, ["7", "9"], x, y); }));
  return { at, rear: wheel(-7, true), front: wheel(7, false), frame, fork, bars, basket, tail };
}

const sheet = (w: number, h: number) => Array.from({ length: h }, () => Array<string>(w).fill("."));

const SIDE = 15;
/** from the side it is all thin lines, so those are set down one by one */
export function sideOf(roll: number): { wheels: string[]; frame: string[]; front: string[] } {
  const [rear, fore, axle] = [5, 19, 9];
  const quarter = Math.PI / 2;
  const wheels = draw(SIDE, (dot) => {
    for (const hub of [rear, fore])
      for (let y = -5; y <= 5; y += 1)
        for (let x = -5; x <= 5; x += 1) {
          const d = Math.hypot(x, y);
          if (d > 5.4) continue;
          const off = (((Math.atan2(y, x) - roll) % quarter) + quarter) % quarter;
          const spoke = Math.min(off, quarter - off) * d < 0.6;
          dot(hub + x, axle + y, d > 4.4 ? "0" : d > 3.5 ? (y < 1 ? "9" : "5") : d < 0.5 ? "7" : spoke ? "4" : "0");
        }
  });
  const frame = draw(SIDE, (dot) => {
    line(dot, [rear, axle], [11, 10], "6");
    line(dot, [rear, axle], [9, 4], "6");
    line(dot, [9, 3], [11, 10], "6");
    line(dot, [11, 10], [17, 5], "6");
    line(dot, [10, 5], [17, 4], "7");
    line(dot, [7, 2], [11, 2], "7");
  });
  const front = draw(SIDE, (dot) => {
    line(dot, [17, 2], [fore, axle], "7");
    line(dot, [15, 1], [18, 1], "7");
    ["99999", "95959", "09990"].forEach((r, y) => [...r].forEach((c, x) => dot(19 + x, 2 + y, c)));
  });
  return { wheels: text(wheels), frame: lined(frame), front: lined(front) };
}

/** stood by the street, with nobody on it */
export function parkedBicycle(): string[] {
  const g = sheet(W, SIDE);
  const { wheels, frame, front } = sideOf(0);
  for (const rows of [wheels, frame, front]) put(g, rows, 0, 0);
  return text(g);
}

export function ridePoses(you: Record<string, string[]>): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  const L = inkOf(you.you_E_i[20]);
  const S = inkOf(you.you_E_i[22]);
  const leg = (ink: string, shoe: string) => amber([`0${ink}${ink}${ink}0.`, `0${ink}${ink}${ink}0.`, `0${shoe}${shoe}${shoe}${shoe}0`, ".0000."]);
  const [near, far] = [leg(L, S), leg("3", "3")];

  /** you go down a dot with each push, and come up again between */
  const dip = (i: number, n: number) => (((i * 2) / n) % 1 < 0.5 ? 0 : 1);
  const rolled = (i: number) => ((i % 3) / 3) * (Math.PI / 2);
  for (let i = 0; i < RIDE_FRAMES.E; i += 1) {
    const g = sheet(W, RIDE_ROWS);
    const top = RIDE_ROWS - SIDE;
    const { wheels, frame, front } = sideOf(rolled(i));
    const turn = (i / RIDE_FRAMES.E) * Math.PI * 2;
    const foot = (rows: string[], a: number) => put(g, rows, 8 + Math.round(1.8 * Math.cos(a)), top + 6 + Math.round(1.3 * Math.sin(a)));
    foot(far, turn + Math.PI);
    put(g, wheels, 0, top);
    put(g, frame, 0, top);
    foot(near, turn);
    put(g, amber(you.you_E_i.slice(0, BODY)), 2, dip(i, RIDE_FRAMES.E));
    // an arm to the handlebar
    put(g, amber(["0000..", `0${L}${L}${L}00`, "000066", "...000"]), 11, 13);
    put(g, front, 0, top);
    out[`ride_E_${i}`] = text(g);
  }

  for (const dir of ["SE", "NE"] as const) {
    const back = dir === "NE";
    // you sit behind the middle of it: higher up coming down a street
    const h = BODY + HIP + 1 + SLANT_FOOT + (back ? -1 : 1);
    const ground = h - 1 - SLANT_FOOT;
    for (let i = 0; i < RIDE_FRAMES[dir]; i += 1) {
      const p = parts(back, h, ground, rolled(i));
      const g = sheet(W, h);
      const lay = (...all: string[][]) => all.forEach((rows) => put(g, rows, 0, 0));
      const turn = (i / RIDE_FRAMES[dir]) * Math.PI * 2;
      const foot = (rows: string[], a: number, side: number) => {
        const [x, y] = p.at(0.2 + 1.9 * Math.cos(a), 3.4 - 1.3 * Math.sin(a)).map(Math.round);
        put(g, rows, x - 3 + (back ? side : -side), y - 2);
      };
      if (back) lay(p.front, p.basket, p.bars);
      else lay(p.rear);
      foot(far, turn + Math.PI, -1);
      lay(p.frame);
      put(g, amber(you[back ? "you_N_i" : "you_S_i"].slice(0, BODY)), back ? 4 : 2, dip(i, RIDE_FRAMES[dir]));
      // an arm to the bars
      if (back) put(g, amber(["00..", `${L}${L}0.`, `${L}${L}${L}0`, `.0${L}6`]), 14, 12);
      foot(near, turn, 1);
      if (back) lay(p.rear, p.tail);
      else lay(p.front, p.fork, p.basket, p.bars);
      out[`ride_${dir}_${i}`] = text(g);
    }
  }

  // towards you, and away: one wheel, the bars, and a foot on either side
  const tread = (i: number, rows: number) => Array.from({ length: rows }, (_, y) =>
    y === rows - 1 ? ".000." : `0${["595", "454", "555", "353"][(y + i) % 4]}0`);
  const pedal = (left: boolean) => {
    const rows = [`0${L}${L}0`, `0${L}${L}0`, `0${S}${S}0`, "0000"];
    return amber(left ? rows : rows.map((r) => [...r].reverse().join("")));
  };
  const wide = 17;
  const mid = 8;
  for (let i = 0; i < 4; i += 1) {
    const up = i < 2 ? 0 : 1;
    const feet = (g: string[][]) => {
      put(g, pedal(true), mid - 5, 18 + up);
      put(g, pedal(false), mid + 2, 19 - up);
    };
    const s = sheet(wide, RIDE_ROWS);
    put(s, amber(you.you_S_i.slice(0, BODY)), 0, dip(i, 4));
    feet(s);
    put(s, tread(i, 7), mid - 2, RIDE_ROWS - 7);
    put(s, [".00000.", "0666660", "0600060"], mid - 3, RIDE_ROWS - 9); // the guard
    put(s, ["0477777777740", ".00000000000."], mid - 6, 14);
    put(s, ["099999990", "093333390", "054545450", "045454540", ".0545450.", "..00000.."], mid - 4, 15);
    put(s, [".000.", "07790", "07970", ".000."], mid - 2, 19); // and the lamp
    out[`ride_S_${i}`] = text(s);
    // from behind your whole back shows, down to the saddle; the bars stick
    // out past your hands, and your knees either side of the wheel
    const n = sheet(wide, RIDE_ROWS);
    put(n, amber(you.you_N_i.slice(0, BODY + 1)), 0, dip(i, 4));
    put(n, ["000", "477", "000"], 0, 16);
    put(n, ["000", "774", "000"], 13, 16);
    put(n, pedal(true), 2, 19 + up);
    put(n, pedal(false), 10, 20 - up);
    // the tyre, all one piece, with a mark on it that comes round
    put(n, Array.from({ length: 6 }, (_, y) => `0${(y + 4 - i) % 4 === 0 ? "33" : "55"}0`), 6, 20);
    put(n, [".00."], 6, 26);
    put(n, ["0000", "0770", "0000"], 6, 20); // the light over it
    put(n, ["066660", ".0000."], 5, 19); // and the saddle over that
    out[`ride_N_${i}`] = text(n);
  }
  return out;
}
