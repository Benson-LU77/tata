/**
 * The bicycle, and you on it. Worked out once in the round, so it is the same
 * bicycle whichever way it goes. With you on it, it is one drawing: it stays
 * grey and you stay amber, so your inks are written out on the amber ramp and
 * the shader leaves both alone.
 */
import { inkOf, put, text } from "./toys";
import { Sheet } from "./turning";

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
const HUB = 7;
const WHEEL = 4.9;
/** rows of you above the bend of your legs, and how high that is */
const BODY = 19;
const HIP = 7;

/** the parts of it along a slanted street, with its wheels turned so far */
function parts(dir: "SE" | "NE", h: number, ground: number, roll: number) {
  const c = Math.SQRT1_2;
  const [ax, an, ox, on] = dir === "SE" ? [c, c, -c, c] : [c, -c, c, c];
  /** so far ahead, so far out to the side nearest us, and so high */
  const at = (ahead: number, out: number, z: number): [number, number, number] => [ahead * ax + out * ox, ahead * an + out * on, z];
  const part = (draw: (s: Sheet) => void) => {
    const s = new Sheet(W, h, ground);
    draw(s);
    const any = (x: number, y: number) => (s.ink[y]?.[x] ?? ".") !== ".";
    // a line round it
    return s.ink.map((r, y) => r.map((ch, x) => (ch === "." && (any(x + 1, y) || any(x - 1, y) || any(x, y + 1) || any(x, y - 1)) ? "0" : ch)).join(""));
  };
  const quarter = Math.PI / 2;
  const axle = WHEEL + 0.6;
  const wheel = (hub: number) => part((s) => {
    for (let r = 0; r <= WHEEL; r += 0.25) {
      for (let k = 0; k < 160; k += 1) {
        const a = (k / 160) * Math.PI * 2;
        const off = (((a + roll) % quarter) + quarter) % quarter;
        const z = Math.sin(a) * r;
        const ink = r > WHEEL - 0.85 ? (z > 2 ? "9" : z < -3 ? "4" : "5") : r < 0.8 ? "7" : Math.min(off, quarter - off) * r < 0.5 ? "5" : "0";
        s.put(...at(hub + Math.cos(a) * r, 0, z + axle), ink);
      }
    }
  });
  const frame = part((s) => {
    const tube = (a: [number, number], b: [number, number], ink: string) => s.rod(at(a[0], 0, a[1]), at(b[0], 0, b[1]), ink);
    tube([-HUB, axle], [-0.5, 4.5], "6");
    tube([-HUB, axle], [-2.8, 9.5], "6");
    tube([-3, 10.5], [-0.5, 4.5], "6");
    tube([-2.8, 9.5], [4.4, 9.8], "7");
    tube([-0.5, 4.5], [4.4, 9.8], "6");
    tube([-4.6, 11.4], [-1.6, 11.4], "7");
  });
  const fork = part((s) => s.rod(at(HUB, 0, axle), at(4.2, 0, 12.6), "7"));
  const bars = part((s) => s.rod(at(3.6, -3.2, 12.8), at(3.6, 3.2, 12.8), "6"));
  const basket = part((s) => {
    for (let a = 5.6; a <= 8.8; a += 0.4)
      for (let o = -2; o <= 2; o += 0.4)
        for (let z = 9.2; z <= 12; z += 0.4) {
          const rim = z > 11.3;
          s.put(...at(a, o, z), rim ? "9" : Math.floor(z) % 2 === 0 && Math.abs(Math.floor(a - o)) % 2 === 0 ? "4" : "5");
        }
  });
  return { at, rear: wheel(-HUB), front: wheel(HUB), frame, fork, bars, basket };
}

const sheet = (w: number, h: number) => Array.from({ length: h }, () => Array<string>(w).fill("."));

const SIDE = 15;
/** from the side it is all thin lines, so those are set down one by one */
export function sideOf(roll: number): { wheels: string[]; frame: string[]; front: string[] } {
  const layer = (draw: (dot: (x: number, y: number, ink: string) => void) => void) => {
    const g = sheet(W, SIDE);
    draw((x, y, ink) => { if (g[y]?.[x] !== undefined) g[y][x] = ink; });
    return g;
  };
  const line = (dot: (x: number, y: number, ink: string) => void, [x0, y0]: number[], [x1, y1]: number[], ink: string) => {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
    for (let k = 0; k <= n; k += 1) dot(Math.round(x0 + ((x1 - x0) * k) / n), Math.round(y0 + ((y1 - y0) * k) / n), ink);
  };
  const [rear, fore, axle] = [5, 19, 9];
  const quarter = Math.PI / 2;
  const wheels = layer((dot) => {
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
  const frame = layer((dot) => {
    line(dot, [rear, axle], [11, 10], "6");
    line(dot, [rear, axle], [9, 4], "6");
    line(dot, [9, 3], [11, 10], "6");
    line(dot, [11, 10], [17, 5], "6");
    line(dot, [10, 5], [17, 4], "7");
    line(dot, [7, 2], [11, 2], "7");
  });
  const front = layer((dot) => {
    line(dot, [17, 2], [fore, axle], "7");
    line(dot, [15, 1], [18, 1], "7");
    ["99999", "95959", "09990"].forEach((r, y) => [...r].forEach((c, x) => dot(19 + x, 2 + y, c)));
  });
  const lined = (g: string[][]) => g.map((r, y) => r.map((ch, x) =>
    (ch === "." && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([i, k]) => !".0".includes(g[y + k]?.[x + i] ?? ".")) ? "0" : ch)).join(""));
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
    put(g, amber(you.you_E_i.slice(0, BODY)), 2, 0);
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
      const p = parts(dir, h, ground, rolled(i));
      const g = sheet(W, h);
      const lay = (...all: string[][]) => all.forEach((rows) => put(g, rows, 0, 0));
      const turn = (i / RIDE_FRAMES[dir]) * Math.PI * 2;
      const foot = (rows: string[], a: number, side: number) => {
        const s = new Sheet(W, h, ground);
        s.put(...p.at(0.2 + 1.9 * Math.cos(a), side, 3.6 - 1.3 * Math.sin(a)), "1");
        const y = s.ink.findIndex((r) => r.includes("1"));
        put(g, rows, s.ink[y].indexOf("1") - 3, y - 2);
      };
      if (back) lay(p.basket, p.front, p.fork, p.bars);
      else lay(p.rear);
      foot(far, turn + Math.PI, -1.5);
      lay(p.frame);
      put(g, amber(you[back ? "you_N_i" : "you_S_i"].slice(0, BODY)), 3, 0);
      foot(near, turn, 1.5);
      if (back) lay(p.rear);
      else lay(p.front, p.fork, p.bars, p.basket);
      out[`ride_${dir}_${i}`] = text(g);
    }
  }

  // towards you, and away: one wheel, the bars, and a foot on either side
  const tread = (i: number, rows: number) => Array.from({ length: rows }, (_, y) =>
    y === 0 || y === rows - 1 ? ".000." : `0${(y + i) % 4 < 2 ? "595" : "353"}0`);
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
    put(s, amber(you.you_S_i.slice(0, BODY)), 0, 0);
    feet(s);
    put(s, tread(i, 9), mid - 2, RIDE_ROWS - 9);
    put(s, ["077777770", "000000000"], mid - 4, 14);
    put(s, ["0999990", "0545450", "0555550", ".00000."], mid - 3, 15);
    out[`ride_S_${i}`] = text(s);
    const n = sheet(wide, RIDE_ROWS);
    put(n, ["07777777770"], mid - 5, 15);
    put(n, amber(you.you_N_i.slice(0, BODY)), 0, 0);
    feet(n);
    put(n, tread(3 - i, 9), mid - 2, RIDE_ROWS - 9);
    put(n, ["0777770", ".00000."], mid - 3, 18);
    out[`ride_N_${i}`] = text(n);
  }
  return out;
}
