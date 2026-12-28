/**
 * Your house: one floor, a pitched roof, a chimney with smoke coming out of
 * it. Worked out in the round, so that it turns with the city, and set down in
 * the same inks as everything drawn by hand. The windows and the door are
 * amber: it is yours.
 */

import type { Perch } from "./landmarks";
import { inkAt } from "./ink";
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
const times = (a: V, k: number): V => [a[0] * k, a[1] * k, a[2] * k];
const plus = (a: V, b: V): V => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const crossed = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** the light stays where it is while the city turns, as it does on the towers:
 *  0 the walls to the south and north, 1 the ones in shade */
type Lit = 0 | 1;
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
const PLAIN = ["6", "5"];
const SEAM = ["9", "8"];
const boards = (...on: ((s: number, k: number) => string | null)[]): Paint => (s, k, lit) => {
  for (const f of on) {
    const ink = f(s, k);
    if (ink) return ink;
  }
  return (k % 0.33 < 0.082 ? SEAM : PLAIN)[lit];
};
const tiles: Paint = (s, k, lit) =>
  k < 0.1 || s < 0.1 || s > W + 2 * EAVE - 0.12 ? "5" : k % 0.24 < 0.075 ? "2" : ["4", "3"][lit];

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
    (_s, k, lit) => (k > STACK.top - H - 0.53 ? ["9", "5"] : ["8", "3"])[lit],
    (s, k) => (s > 0.1 && s < STACK.side - 0.1 && k > 0.1 && k < STACK.side - 0.1 ? "1" : "6")),
  // the step in front of the door
  ...box(DOOR_X - DOOR.w / 2 - 0.12, 0, Z, DOOR.w + 0.24, 0.12, 0.42, (_s, _k, lit) => ["9", "8"][lit], () => "6"),
];

const WIDE = 84;
const TALL = 104;
/** rows above the ground line, at the middle of the house */
const GROUND = 74;
const EMPTY = 46; // "."
/** the house from any side at all, a character code to a pixel. `foot`: how
 *  many rows of it are below the ground line */
function drawn(yaw: number): { ink: Uint8Array; foot: number } {
  const right: V = [Math.cos(yaw), 0, -Math.sin(yaw)];
  const up: V = [-SE * Math.sin(yaw), CE, -SE * Math.cos(yaw)];
  const eye: V = [CE * Math.sin(yaw), SE, CE * Math.cos(yaw)];
  const ink = new Uint8Array(WIDE * TALL).fill(EMPTY);
  const near = new Float32Array(WIDE * TALL).fill(-Infinity);
  for (const { o, a, b, paint } of FACES) {
    const [la, lb] = [Math.sqrt(dot(a, a)), Math.sqrt(dot(b, b))];
    const [A, B] = [times(a, 1 / la), times(b, 1 / lb)];
    const n = crossed(A, B);
    const facing = dot(n, eye);
    if (facing < 1e-3) continue; // its back
    const lit: Lit = Math.abs(n[0]) > 0.5 || (n[1] > 0.1 && n[2] < -0.1) ? 1 : 0;
    const corners = [o, plus(o, a), plus(o, b), plus(plus(o, a), b)];
    const across = corners.map((p) => dot(p, right) * PX + WIDE / 2);
    const down = corners.map((p) => GROUND - dot(p, up) * PX);
    // where a pixel falls on the face, and how near: all of them go up evenly
    // from one pixel to the next
    const [tx, ty] = [-dot(n, right) / facing, -dot(n, up) / facing];
    const t0 = dot(n, o) / facing;
    const [ae, be] = [dot(A, eye), dot(B, eye)];
    const [sx, sy, s0] = [dot(A, right) + tx * ae, dot(A, up) + ty * ae, t0 * ae - dot(A, o)];
    const [kx, ky, k0] = [dot(B, right) + tx * be, dot(B, up) + ty * be, t0 * be - dot(B, o)];
    const [y1, x1] = [Math.min(TALL - 1, Math.max(...down)), Math.min(WIDE - 1, Math.max(...across))];
    for (let y = Math.max(0, Math.floor(Math.min(...down))); y <= y1; y += 1) {
      const v = (GROUND - y - 0.5) / PX;
      for (let x = Math.max(0, Math.floor(Math.min(...across))); x <= x1; x += 1) {
        const u = (x + 0.5 - WIDE / 2) / PX;
        const s = s0 + sx * u + sy * v;
        const k = k0 + kx * u + ky * v;
        if (s < -1e-6 || k < -1e-6 || s > la || k > lb) continue;
        const t = t0 + tx * u + ty * v;
        const at = y * WIDE + x;
        if (t <= near[at]) continue;
        const c = paint(s, k, lit);
        if (!c) continue;
        ink[at] = c.charCodeAt(0);
        near[at] = t;
      }
    }
  }
  // an edge all round, and the last row there is
  let last = 0;
  const bare = ink.slice();
  for (let y = 1; y < TALL - 1; y += 1) {
    for (let x = 1; x < WIDE - 1; x += 1) {
      const at = y * WIDE + x;
      if (bare[at] === EMPTY && (bare[at - 1] !== EMPTY || bare[at + 1] !== EMPTY || bare[at - WIDE] !== EMPTY || bare[at + WIDE] !== EMPTY)) ink[at] = 48;
      if (ink[at] !== EMPTY) last = y;
    }
  }
  return { ink, foot: last + 1 - GROUND };
}

/** shut: nobody in, a lamp left on; open: somebody in the doorway; home: you
 *  are in, and every light is on */
export type HouseState = "shut" | "open" | "home";
const LIGHTS: Record<HouseState, Record<string, string>> = {
  shut: { U: "f", L: "e", D: "c", W: "f", K: "7" },
  open: { U: "f", L: "e", D: "f", W: "g", K: "f" },
  home: { U: "g", L: "f", D: "d", W: "g", K: "7" },
};
/** everything that turns by eighths can be drawn beforehand. This is a building,
 *  and has to stay put while the city turns under your finger: it is drawn
 *  afresh for wherever you are looking from */
export const HOUSE_SHEET = 128;
export type HouseView = { w: number; h: number; foot: number };
export function drawHouse(into: Uint8Array, yaw: number, state: HouseState): HouseView {
  const { ink, foot } = drawn(yaw);
  const lights = LIGHTS[state];
  into.fill(255);
  for (let y = 0; y < GROUND + foot; y += 1) {
    for (let x = 0; x < WIDE; x += 1) {
      const c = ink[y * WIDE + x];
      if (c === EMPTY) continue;
      const ch = String.fromCharCode(c);
      into[(y * HOUSE_SHEET + x) * 4 + 3] = inkAt(lights[ch] ?? ch) * 8 + 4;
    }
  }
  return { w: WIDE, h: GROUND + foot, foot };
}

/** its outline from each of the eight sides the city comes to rest on, for a
 *  finger to find */
const views = Array.from({ length: 8 }, (_, i) => {
  const { ink, foot } = drawn((i * Math.PI) / 4);
  return { foot, rows: Array.from({ length: GROUND + foot }, (_r, y) =>
    String.fromCharCode(...ink.subarray(y * WIDE, (y + 1) * WIDE)).replace(/[ULDWK]/g, (c) => LIGHTS.shut[c])) };
});
const eighthOf = (yaw: number) => ((Math.round(yaw / (Math.PI / 4)) % 8) + 8) % 8;
export const houseSeen = (yaw: number): Seen => {
  const i = eighthOf(yaw);
  return { name: `cottage_${i}`, mirror: 0, foot: views[i].foot };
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
  ...Object.fromEntries(views.map((v, i) => [`cottage_${i}`, v.rows])),
  ...Object.fromEntries([false, true].flatMap((home) =>
    Array.from({ length: BEATS }, (_, b) => [`smoke_${home ? "b" : "a"}_${b}`, smoke(b, home)]))),
};
