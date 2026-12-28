/**
 * You on the bicycle, in one piece: it stays grey and you stay amber, so your
 * inks are written out on the amber ramp and the shader leaves both alone.
 */
import { SPRITES } from "./data";
import { inkOf, put, text } from "./toys";

type Dir = "E" | "S" | "N";
/** drawings to one turn of the pedals */
export const RIDE_FRAMES: Record<Dir, number> = { E: 16, S: 4, N: 4 };
/** how far one turn of them takes you: the wheels go round once */
const TURN = 4.2;
/** rows of you above the ground when you sit on it, less those on foot */
export const SADDLE = 5;
export const RIDE_ROWS = 29;

export const rideFrame = (dir: Dir, rode: number): string =>
  `ride_${dir}_${Math.floor((rode / TURN) * RIDE_FRAMES[dir] + 1e-6) % RIDE_FRAMES[dir]}`;

const amber = (rows: string[]) => rows.map((r) => r.replace(/[0-9]/g, (c) => "abcdefghij"[Number(c)]));

/** the wheels with their spokes turned so far */
const rolled = (bike: string[], roll: number) => bike.map((r, y) => [...r].map((ch, x) => {
  for (const hub of [7, 25]) {
    const [dx, dy] = [x - hub, y - 11];
    const d = Math.hypot(dx, dy);
    if (d <= 1 || d >= 5.4 || !".03".includes(ch)) continue;
    const quarter = Math.PI / 2;
    const a = ((((Math.atan2(dy, dx) - roll) % quarter) + quarter) % quarter);
    return Math.min(a, quarter - a) * d < 0.75 ? "5" : "0";
  }
  return ch;
}).join(""));

export function ridePoses(you: Record<string, string[]>): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  const bike = SPRITES.orn_bicycle;
  const L = inkOf(you.you_E_i[20]);
  const S = inkOf(you.you_E_i[22]);
  const leg = (ink: string, shoe: string) => amber([`0${ink}${ink}${ink}0.`, `0${ink}${ink}${ink}0.`, `0${shoe}${shoe}${shoe}${shoe}0`, "000000"]);
  const sheet = (w: number) => Array.from({ length: RIDE_ROWS }, () => Array<string>(w).fill("."));
  const top = RIDE_ROWS - bike.length;

  for (let i = 0; i < RIDE_FRAMES.E; i += 1) {
    const g = sheet(bike[0].length);
    // round and round: short legs, so a wide circle for the feet to be seen
    const turn = (i / RIDE_FRAMES.E) * Math.PI * 2;
    const [near, far] = [turn, turn + Math.PI].map((a) => [Math.round(1.5 + 1.8 * Math.cos(a)), Math.round(1 + 1.2 * Math.sin(a))]);
    put(g, leg("3", "3"), 11 + far[0], top + 7 + far[1]);
    put(g, rolled(bike, ((i % 4) / 4) * (Math.PI / 2)), 0, top);
    put(g, leg(L, S), 11 + near[0], top + 7 + near[1]);
    put(g, amber(you.you_E_i.slice(0, 19)), 5, 0);
    // an arm to the handlebar
    put(g, amber(["0000..", `0${L}${L}${L}00`, "000060", "...000"]), 14, top + 1);
    put(g, bike.slice(0, 2).map((r) => r.slice(18, 24)), 18, top);
    out[`ride_E_${i}`] = text(g);
  }

  // towards you, and away: one wheel, the bars, and a foot on either side
  const tread = (i: number, rows: number) => Array.from({ length: rows }, (_, y) =>
    y === 0 || y === rows - 1 ? ".000." : `0${(y + i) % 4 < 2 ? "595" : "353"}0`);
  const foot = (left: boolean) => {
    const rows = [`0${L}${L}0`, `0${L}${L}0`, `0${S}${S}0`, "0000"];
    return amber(left ? rows : rows.map((r) => [...r].reverse().join("")));
  };
  const wide = you.you_S_i[0].length;
  const W = wide + 1 - (wide % 2);
  const mid = (W - 1) / 2;
  for (let i = 0; i < 4; i += 1) {
    const up = i < 2 ? 0 : 1;
    const feet = (g: string[][]) => {
      put(g, foot(true), mid - 5, 18 + up);
      put(g, foot(false), mid + 2, 19 - up);
    };
    const s = sheet(W);
    put(s, amber(you.you_S_i.slice(0, 19)), 0, 0);
    feet(s);
    put(s, tread(i, 11), mid - 2, RIDE_ROWS - 11);
    put(s, ["07777777770", "00000000000"], mid - 5, 14);
    put(s, ["099999990", "096969690", "099999990", ".0555550.", "..00000.."], mid - 4, 15);
    out[`ride_S_${i}`] = text(s);
    const n = sheet(W);
    put(n, tread(3 - i, 11), mid - 2, RIDE_ROWS - 11);
    put(n, ["07777777770", "00000000000"], mid - 5, 14);
    put(n, amber(you.you_N_i.slice(0, 19)), 0, 0);
    feet(n);
    put(n, ["0777770", ".00000."], mid - 3, 18);
    out[`ride_N_${i}`] = text(n);
  }
  return out;
}
