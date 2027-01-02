/**
 * Down in the street, behind your own back.
 *
 * The map is looked at through a very long lens, which is as good as none:
 * nothing gets smaller further off. To come down, that one lens shortens as
 * it drops in behind you, so there is never a cut from one picture to another.
 * `p` is how far down it is: 0 the map, 1 the street.
 */

type Spot = { x: number; z: number };
type Box = Spot & { half: number; tall: number };
export type Finger = { x: number; y: number };

/** the map's own tilt, as city3d has it */
const MAP_TILT = 0.62;
/** so long a lens that the map looks the way it does without one (degrees) */
const LONG = 4;
const WIDE = 55;
/** no wider than this from side to side, or a desk's screen bends at its edges */
const WIDE_ACROSS = 78;
/** the map hangs this far below the middle of the screen, in half screens */
const MAP_DROP = 0.28;
const RAD = Math.PI / 180;

/** how far behind you: as it comes, and as near and far as two fingers take it */
export const BACK = 9;
const BACK_NEAR = 4.5;
const BACK_FAR = 15;
/** in a corner it comes no closer than this */
const BACK_LEAST = 2.6;
/** how far up and down you can look from there */
const TILT_LOW = -0.2;
const TILT_HIGH = 0.5;
const TILT = 0.015;

const mix = (a: number, b: number, p: number) => a + (b - a) * p;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export const clampBack = (v: number) => clamp(v, BACK_NEAR, BACK_FAR);
export const clampTilt = (v: number) => clamp(v, TILT_LOW, TILT_HIGH);
export const streetTilt = TILT;

export type Lens = {
  /** the lens, top to bottom, in radians */
  fov: number;
  /** above the horizon, and how far off what it looks at */
  tilt: number;
  dist: number;
  /** how high over the ground it looks */
  aim: number;
  /** the picture slid down by so many half screens */
  drop: number;
};

/** the lens on its way down. `view`: world units top to bottom of the map */
export function lensAt(p: number, view: number, aspect: number, back = BACK, tilt = TILT): Lens {
  const wide = Math.min(WIDE * RAD, 2 * Math.atan(Math.tan((WIDE_ACROSS * RAD) / 2) / aspect));
  const fov = Math.exp(mix(Math.log(LONG * RAD), Math.log(wide), p));
  const tall = Math.exp(mix(Math.log(view), Math.log(2 * back * Math.tan(wide / 2)), p));
  const dist = tall / 2 / Math.tan(fov / 2);
  const aim = mix(0, 1.25 + 1.2 * Math.min(1, back / BACK), p);
  // never under the pavement
  const low = Math.asin(clamp((0.55 - aim) / dist, -1, 1));
  return { fov, dist, aim, tilt: Math.max(low, mix(MAP_TILT, tilt, p)), drop: MAP_DROP * (1 - p) };
}

/** the short way round, -pi to pi */
export const around = (by: number) => by - 2 * Math.PI * Math.round(by / (2 * Math.PI));

/** how much room the lens has behind you, before something solid. `yaw`: the
 *  way from you to the lens */
export function roomBehind(you: Spot, yaw: number, boxes: Box[], back: number, aim = 2.4): number {
  const dx = Math.sin(yaw);
  const dz = Math.cos(yaw);
  let room = back;
  for (const b of boxes) {
    if (Math.abs(b.x - you.x) > room + b.half + 1 || Math.abs(b.z - you.z) > room + b.half + 1) continue;
    // the line to the lens, with a little width to it
    const half = b.half + 0.25;
    let near = 0;
    let far = room;
    for (const [d, o] of [[dx, b.x - you.x], [dz, b.z - you.z]]) {
      if (Math.abs(d) < 1e-6) {
        if (Math.abs(o) > half) far = -1;
        continue;
      }
      const [s, e] = [(o - half) / d, (o + half) / d];
      near = Math.max(near, Math.min(s, e));
      far = Math.min(far, Math.max(s, e));
    }
    if (near > far || far < 0) continue;
    // over the roof of something low it sees you all the same
    if (b.tall < 0.9 + (aim - 0.9) * (near / back)) continue;
    room = Math.min(room, near - 0.15);
  }
  return Math.max(Math.min(BACK_LEAST, back), room);
}

/** which way to look down the street from there: along it, whichever way is
 *  open, and not far from the way the map was turned. The answer is the way
 *  from you to the lens, and no further round than it has to be */
export function streetHeading(you: Spot, yaw: number, boxes: Box[]): number {
  let best = yaw;
  let most = -Infinity;
  for (let k = 0; k < 4; k += 1) {
    const turn = around((k * Math.PI) / 2 - yaw);
    const to = yaw + turn;
    const ahead = roomBehind(you, to + Math.PI, boxes, 30);
    const score = ahead + roomBehind(you, to, boxes, BACK) * 2 - Math.abs(turn) * 9;
    if (score > most + 1e-6) {
      most = score;
      best = to;
    }
  }
  return best;
}

/** the map again: turned as little as it takes to sit the way it did, give or
 *  take a quarter */
export function mapHeading(yaw: number, was: number): number {
  const quarter = Math.PI / 2;
  return was + Math.round((yaw - was) / quarter) * quarter;
}

/**
 * What two fingers mean, going by the maps everybody has on their phone: both
 * up the screen side by side tips it over, both down brings it back, and
 * anything else moves, turns or zooms it. Undecided until they have moved.
 * `alone`: how many times running the same one has moved. A phone tells of one
 * finger at a time, and in a quick swipe the first is a long way ahead.
 */
export function twoFingers(from: [Finger, Finger], to: [Finger, Finger], down: boolean, alone = 3): "tilt" | "map" | null {
  const d = from.map((f, i) => ({ x: to[i].x - f.x, y: to[i].y - f.y }));
  const far = d.map((v) => Math.hypot(v.x, v.y));
  if (Math.max(...far) < 8) return null;
  const [a, b] = d;
  if (Math.min(...far) < 4) return Math.max(...far) > 20 && alone > 2 ? "map" : null; // the other one is still resting
  const upright = d.every((v) => Math.abs(v.y) > Math.abs(v.x) * 1.4);
  const together = a.y * b.y > 0 && Math.min(Math.abs(a.y), Math.abs(b.y)) > Math.max(Math.abs(a.y), Math.abs(b.y)) * 0.35;
  if (!upright || !together) return "map";
  return a.y < 0 || down ? "tilt" : "map"; // there is nothing above the map
}

/** how far down the lens is, for fingers that have gone `dy` along a screen so tall */
export const tipped = (from: number, dy: number, tall: number) => clamp(from - dy / (tall * 0.38), 0, 1);

/** let go of half way: on to the end it was going for. `speed`: of p, a second */
export function landsDown(p: number, from: number, speed: number): boolean {
  if (Math.abs(speed) > 0.9) return speed > 0;
  return from > 0.5 ? p > 0.7 : p > 0.3;
}

/** a walk pointed at from down here goes as far as you can see, no further */
export function inSight(you: Spot, at: Spot, far = 30): Spot {
  const d = Math.hypot(at.x - you.x, at.z - you.z);
  return d <= far ? at : { x: you.x + ((at.x - you.x) / d) * far, z: you.z + ((at.z - you.z) / d) * far };
}

/** how many screens wide the sky is, all the way round: a whole number, so that
 *  it meets itself behind you */
export const skyRound = (aspect: number, fov: number) => Math.max(2, Math.round((2 * Math.PI) / (2 * Math.tan(fov / 2) * aspect)));

/* ---------- a finger held down: you keep walking ---------- */

/** so long without moving, and it is held */
export const STRIDE_MS = 300;
const STRIDE_SLOW = 2;
const STRIDE_FAST = 3.8;
/** units a second, this long after you set off */
export const strideSpeed = (seconds: number) => mix(STRIDE_SLOW, STRIDE_FAST, clamp((seconds - 0.6) / 2, 0, 1));

/** a finger is never quite still: this much is not a turn yet */
const STEER_SLACK = 12;
/** this far off, and it is as sharp a turn as there is */
export const STEER_FULL = 90;
const STEER_MOST = 1.7;
/** how fast the way ahead turns, in radians a second, for a finger so far to
 *  the right of where it was put down. To the right is less, as yaw goes */
export function steer(dx: number): number {
  const k = clamp((Math.abs(dx) - STEER_SLACK) / (STEER_FULL - STEER_SLACK), 0, 1);
  return -Math.sign(dx) * STEER_MOST * k ** 1.4;
}
