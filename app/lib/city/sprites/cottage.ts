/**
 * Your house: one floor, a pitched roof, a chimney with smoke coming out of
 * it. Worked out in the round, so that it turns with the city, and set down in
 * the same inks as everything drawn by hand. The windows and the door are
 * amber: it is yours.
 */

import type { Perch } from "./landmarks";
import type { Seen } from "./turning";

/** drawn pixels to a world unit; TEXEL, which lives where these are gathered */
const PX = 15;
const SE = Math.sin(0.62);
const CE = Math.cos(0.62);

/** the walls, in world units: along x, along z, and up */
export const WALLS = { w: 2.9, d: 2.3, h: 1.75 };
const RISE = 1.25;
const EAVE = 0.24;
/** the middle of the door, along the south wall from the middle of the house */
export const DOOR_X = -0.74;
const { w: W, d: D, h: H } = WALLS;
const DOOR = { x: DOOR_X + W / 2 - 0.39, w: 0.78, h: 1.4 };
const STACK = { x: -0.87, z: -0.1, side: 0.42, top: H + RISE + 0.42 };

type V = [number, number, number];
const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const minus = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const times = (a: V, k: number): V => [a[0] * k, a[1] * k, a[2] * k];
const plus = (a: V, b: V): V => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const crossed = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** how much a face is turned to the light, which comes from the upper left:
 *  0 full on, 1 a little away, 2 in shade */
type Lit = 0 | 1 | 2;
/** what is at `s` along a face and `k` up it. Besides inks: U and L are the
 *  upper and lower panes, D the door, W its window, K its knob */
type Paint = (s: number, k: number, lit: Lit) => string | null;
type Face = { o: V; a: V; b: V; paint: Paint };

const glass = (s: number, k: number, x: number, y: number, w = 0.85, h = 0.75): string | null => {
  const [i, j] = [s - x, k - y];
  if (i < 0 || i >= w || j < 0 || j >= h) return null;
  const frame = 0.095;
  if (i < frame || i > w - frame || j < frame || j > h - frame) return "1";
  if (Math.abs(i - w / 2) < 0.05 || Math.abs(j - h / 2) < 0.045) return "1";
  return j > h / 2 ? "U" : "L";
};
const door = (s: number, k: number): string | null => {
  const i = s - DOOR.x;
  if (i < 0 || i >= DOOR.w || k >= DOOR.h) return null;
  if (i < 0.09 || i > DOOR.w - 0.09 || k > DOOR.h - 0.09) return "1";
  if (k > DOOR.h * 0.58 && k < DOOR.h * 0.8 && i > DOOR.w * 0.3 && i < DOOR.w * 0.7) return "W";
  return Math.abs(i - DOOR.w * 0.8) < 0.05 && Math.abs(k - DOOR.h * 0.45) < 0.05 ? "K" : "D";
};
/** boards, with a seam between them */
const PLAIN = ["6", "6", "5"];
const SEAM = ["9", "9", "8"];
const boards = (...on: ((s: number, k: number) => string | null)[]): Paint => (s, k, lit) => {
  for (const f of on) {
    const ink = f(s, k);
    if (ink) return ink;
  }
  return (k % 0.33 < 0.082 ? SEAM : PLAIN)[lit];
};
const tiles: Paint = (s, k, lit) =>
  k < 0.1 || s < 0.1 || s > W + 2 * EAVE - 0.12 ? "5" : k % 0.24 < 0.075 ? "2" : ["4", "4", "3"][lit];

/** the peak of the end walls */
const peak = (s: number) => RISE * (1 - Math.abs(s - D / 2) / (D / 2));
const gable = (round: boolean): Paint => {
  const wood = boards();
  return (s, k, lit) => {
    if (k > peak(s)) return null;
    const r = round ? Math.hypot(s - D / 2, k - 0.42) : 9;
    return r < 0.16 ? "U" : r < 0.24 ? "1" : wood(s, k + H, lit);
  };
};
/** the board along the edge of the roof */
const slope = RISE / (D / 2);
const barge: Paint = (s, k) => {
  const deep = D + 2 * EAVE;
  const under = (RISE + EAVE * slope) * (1 - Math.abs(s - deep / 2) / (deep / 2)) - k + 0.1;
  return under >= 0 && under < 0.17 ? "5" : null;
};

const box = (x: number, y: number, z: number, w: number, h: number, d: number, wall: Paint, top: Paint): Face[] => [
  { o: [x, y, z + d], a: [w, 0, 0], b: [0, h, 0], paint: wall },
  { o: [x + w, y, z + d], a: [0, 0, -d], b: [0, h, 0], paint: wall },
  { o: [x + w, y, z], a: [-w, 0, 0], b: [0, h, 0], paint: wall },
  { o: [x, y, z], a: [0, 0, d], b: [0, h, 0], paint: wall },
  { o: [x, y + h, z + d], a: [w, 0, 0], b: [0, 0, -d], paint: top },
];
const [X, Z] = [W / 2, D / 2];
const low = H - EAVE * slope;
const FACES: Face[] = [
  // south, east, north, west: each from its left end, as you stand before it
  { o: [-X, 0, Z], a: [W, 0, 0], b: [0, H, 0], paint: boards(door, (s, k) => glass(s, k, 1.6, 0.62)) },
  { o: [X, 0, Z], a: [0, 0, -D], b: [0, H, 0], paint: boards((s, k) => glass(s, k, 0.72, 0.62)) },
  { o: [X, 0, -Z], a: [-W, 0, 0], b: [0, H, 0], paint: boards((s, k) => glass(s, k, 0.45, 0.62), (s, k) => glass(s, k, 1.6, 0.62)) },
  { o: [-X, 0, -Z], a: [0, 0, D], b: [0, H, 0], paint: boards((s, k) => glass(s, k, 0.72, 0.62)) },
  { o: [X, H, Z], a: [0, 0, -D], b: [0, RISE, 0], paint: gable(true) },
  { o: [-X, H, -Z], a: [0, 0, D], b: [0, RISE, 0], paint: gable(false) },
  { o: [-X - EAVE, low, Z + EAVE], a: [W + 2 * EAVE, 0, 0], b: [0, H + RISE - low, -Z - EAVE], paint: tiles },
  { o: [X + EAVE, low, -Z - EAVE], a: [-W - 2 * EAVE, 0, 0], b: [0, H + RISE - low, Z + EAVE], paint: tiles },
  { o: [X + EAVE, low - 0.02, Z + EAVE], a: [0, 0, -D - 2 * EAVE], b: [0, H + RISE - low + 0.12, 0], paint: barge },
  { o: [-X - EAVE, low - 0.02, -Z - EAVE], a: [0, 0, D + 2 * EAVE], b: [0, H + RISE - low + 0.12, 0], paint: barge },
  ...box(STACK.x, H + 0.4, STACK.z - 0.21, STACK.side, STACK.top - H - 0.4, STACK.side,
    (_s, k, lit) => (k > STACK.top - H - 0.53 ? ["9", "9", "5"] : ["8", "8", "3"])[lit],
    (s, k) => (s > 0.1 && s < STACK.side - 0.1 && k > 0.1 && k < STACK.side - 0.1 ? "1" : "6")),
  // the step in front of the door
  ...box(DOOR_X - DOOR.w / 2 - 0.12, 0, Z, DOOR.w + 0.24, 0.12, 0.42, (_s, _k, lit) => ["9", "9", "8"][lit], () => "6"),
];

const WIDE = 84;
const TALL = 104;
const GROUND = 74;
/** the house from `yaw`, trimmed evenly about its middle */
function drawn(yaw: number): { rows: string[]; foot: number } {
  const right: V = [Math.cos(yaw), 0, -Math.sin(yaw)];
  const up: V = [-SE * Math.sin(yaw), CE, -SE * Math.cos(yaw)];
  const eye: V = [CE * Math.sin(yaw), SE, CE * Math.cos(yaw)];
  const ink = Array.from({ length: TALL }, () => new Array<string>(WIDE).fill("."));
  const near = new Float32Array(WIDE * TALL).fill(-Infinity);
  for (const { o, a, b, paint } of FACES) {
    const [la, lb] = [Math.sqrt(dot(a, a)), Math.sqrt(dot(b, b))];
    const [A, B] = [times(a, 1 / la), times(b, 1 / lb)];
    const n = crossed(A, B);
    const facing = dot(n, eye);
    if (facing < 1e-3) continue; // its back
    const side = dot(n, right);
    const lit: Lit = side > 0.3 ? 2 : side < -0.3 ? 0 : 1;
    const corners = [o, plus(o, a), plus(o, b), plus(plus(o, a), b)];
    const across = corners.map((p) => dot(p, right) * PX + WIDE / 2);
    const down = corners.map((p) => GROUND - dot(p, up) * PX);
    for (let y = Math.max(0, Math.floor(Math.min(...down))); y <= Math.min(TALL - 1, Math.max(...down)); y += 1) {
      for (let x = Math.max(0, Math.floor(Math.min(...across))); x <= Math.min(WIDE - 1, Math.max(...across)); x += 1) {
        const p = plus(times(right, (x + 0.5 - WIDE / 2) / PX), times(up, (GROUND - y - 0.5) / PX));
        const t = dot(n, minus(o, p)) / facing;
        const at = minus(plus(p, times(eye, t)), o);
        const [s, k] = [dot(at, A), dot(at, B)];
        if (s < -1e-6 || k < -1e-6 || s > la || k > lb || t <= near[y * WIDE + x]) continue;
        const c = paint(s, k, lit);
        if (!c) continue;
        ink[y][x] = c;
        near[y * WIDE + x] = t;
      }
    }
  }
  const edged = ink.map((row, y) => row.map((c, x) =>
    c === "." && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([i, j]) => (ink[y + j]?.[x + i] ?? ".") !== ".") ? "0" : c));
  const rows = edged.map((r) => r.join(""));
  const [top, end] = [rows.findIndex((r) => /[^.]/.test(r)), rows.findLastIndex((r) => /[^.]/.test(r))];
  const cut = Math.min(...rows.map((r) => Math.min(...[r.search(/[^.]/), [...r].reverse().join("").search(/[^.]/)].map((i) => (i < 0 ? WIDE : i)))));
  return { rows: rows.slice(top, end + 1).map((r) => r.slice(cut, WIDE - cut)), foot: end + 1 - GROUND };
}

/** shut: nobody in, a lamp left on; open: somebody in the doorway; home: you
 *  are in, and every light is on */
export type HouseState = "shut" | "open" | "home";
const LIGHTS: Record<HouseState, Record<string, string>> = {
  shut: { U: "f", L: "e", D: "c", W: "f", K: "7" },
  open: { U: "f", L: "e", D: "f", W: "g", K: "f" },
  home: { U: "g", L: "f", D: "d", W: "g", K: "7" },
};
const views = Array.from({ length: 8 }, (_, i) => drawn((i * Math.PI) / 4));
const nameOf = (eighth: number, state: HouseState) => `cottage_${eighth}_${state}`;
const eighthOf = (yaw: number) => ((Math.round(yaw / (Math.PI / 4)) % 8) + 8) % 8;
export const houseSeen = (yaw: number, state: HouseState): Seen => {
  const i = eighthOf(yaw);
  return { name: nameOf(i, state), mirror: 0, foot: views[i].foot };
};

/* ---------- the smoke ---------- */

/** the mouth of the chimney */
export const chimney: Perch = { x: STACK.x + STACK.side / 2, z: STACK.z, up: STACK.top * CE * PX - 1 };
const PUFFS = 6;
const BEATS = 8;
const SMOKE_FPS = 5;
/** puffs on their way up: each wanders to the right as it goes, swells, and
 *  comes apart. A lazy thread when you are out, more of it when you are in */
function smoke(beat: number, home: boolean): string[] {
  const [w, h] = [27, 38];
  const g = Array.from({ length: h }, () => new Array<string>(w).fill("."));
  for (let i = PUFFS - 1; i >= 0; i -= 1) {
    const age = (i + beat / BEATS) / PUFFS; // 0 at the chimney, 1 gone
    const r = (home ? 2.2 : 1.7) + age * (home ? 3.6 : 2.4);
    const x = w / 2 - 2 + age * age * 9 + Math.sin(age * 8) * 1.8;
    const y = h - 2 - age * 30;
    for (let j = 0; j < h; j += 1) {
      for (let c = 0; c < w; c += 1) {
        const [dx, dy] = [c + 0.5 - x, j + 0.5 - y];
        const d = Math.hypot(dx, dy * 1.15) / r;
        // thinner towards the end, from the edge inwards
        if (d > 1 || (age > 0.55 && d > 1.8 - age * 1.6)) continue;
        const shade = dx + dy > r * 0.45;
        g[j][c] = age < 0.3 ? (shade ? "8" : "9") : age < 0.6 ? (shade ? "4" : "8") : shade ? "3" : "4";
      }
    }
  }
  return g.map((r) => r.join(""));
}
export const smokeSeen = (t: number, home: boolean): string => `smoke_${home ? "b" : "a"}_${Math.floor(t * SMOKE_FPS) % BEATS}`;

export const COTTAGE_PX: Record<string, string[]> = {
  ...Object.fromEntries((Object.keys(LIGHTS) as HouseState[]).flatMap((state) =>
    views.map((v, i) => [nameOf(i, state), v.rows.map((r) => r.replace(/[ULDWK]/g, (c) => LIGHTS[state][c]))]))),
  ...Object.fromEntries([false, true].flatMap((home) =>
    Array.from({ length: BEATS }, (_, b) => [`smoke_${home ? "b" : "a"}_${b}`, smoke(b, home)]))),
};
