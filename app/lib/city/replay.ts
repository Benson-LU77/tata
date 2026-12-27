/**
 * Watching the city grow, from its first page to tonight.
 *
 * It used to change the date and leave the camera where it stood. The city's
 * middle moves as months are taken away and put back, so the camera was thrown
 * out over the dark and nobody saw a tower go up. Now one month fills the
 * screen while its pages rise, the camera slides on to the next, and at the
 * end it steps back until all of it is in.
 */

import type { CityPlan } from "./plan";
import { BLOCK_SPAN_X, BLOCK_SPAN_Z } from "./residents";

/** `date` is how far the city has got. "2026-04-00" is April's bare ground */
export type ReplayBeat = { at: number; date: string };
export type ReplayScore = {
  beats: ReplayBeat[];
  /** the last month is up: step back */
  whole: number;
  end: number;
};

/** what the city is showing: up to a date, or all of it from further off.
 *  `roof` is the tallest it ever gets, in storeys, so that every month is
 *  looked at from the same distance */
export type Replay = { date: string; whole: boolean; roof: number };

/** how long the whole of it stays on show, the stepping back included */
export const WHOLE_MS = 5000;
const YEAR_MS = 24000; // a year's worth of months shares about this
const MONTH_MIN = 1200;
const MONTH_MAX = 5000;
const BEAT_MIN = 120; // closer together than this, pages go up in twos and threes
const BEAT_MAX = 900;
/** getting there first, and a moment for the last roof to land */
const PAUSE = 600;
const FIRST_PAUSE = 1000; // from the street up to where a month fits

export function replayScore(dates: string[]): ReplayScore {
  const months = new Map<string, string[]>();
  for (const date of [...new Set(dates)].sort()) {
    const month = date.slice(0, 7);
    const days = months.get(month);
    if (days) days.push(date);
    else months.set(month, [date]);
  }
  const each = Math.min(MONTH_MAX, Math.max(MONTH_MIN, YEAR_MS / Math.max(1, months.size)));
  const pause = Math.min(PAUSE, each * 0.3);
  const room = each - pause * 2;
  const beats: ReplayBeat[] = [];
  let at = 0;
  for (const [month, days] of months) {
    beats.push({ at, date: `${month}-00` });
    at += beats.length === 1 ? FIRST_PAUSE : pause;
    const n = Math.min(days.length, Math.max(1, Math.floor(room / BEAT_MIN)));
    for (let i = 1; i <= n; i += 1) {
      beats.push({ at, date: days[Math.ceil((i * days.length) / n) - 1] });
      at += Math.min(BEAT_MAX, room / n);
    }
    at += pause;
  }
  return { beats, whole: at, end: at + WHOLE_MS };
}

/** has this page been written yet, as far as the replay has got? */
export const stands = (written: string, date: string) => written <= date;

/* ---------- the camera ---------- */

/** the camera looks at a point this far below the middle of the screen, in
 *  screens: the sky gets the larger half */
export const LENS_LIFT = 0.14;
/** the screen a month may fill: under the banner, above the compass */
const CLEAR_TOP = 0.2;
const CLEAR_BOTTOM = 0.1;
/** the ring road and a little of the shore */
const EDGE = 3.5;

export type Shot = { x: number; z: number; view: number };

/** the closest the camera can stand with all of these months in the picture.
 *  `tall` is the highest roof, in world units */
export function frameOn(blocks: CityPlan["blocks"], yaw: number, aspect: number, tilt: number, tall: number): Shot {
  const s = Math.sin(yaw);
  const c = Math.cos(yaw);
  let left = Infinity;
  let right = -Infinity;
  let low = Infinity;
  let high = -Infinity;
  for (const b of blocks) {
    for (const x of [b.x - EDGE, b.x + BLOCK_SPAN_X + EDGE]) {
      for (const z of [b.z - EDGE, b.z + BLOCK_SPAN_Z + EDGE]) {
        const across = x * c - z * s;
        const up = -(x * s + z * c) * Math.sin(tilt);
        left = Math.min(left, across);
        right = Math.max(right, across);
        low = Math.min(low, up);
        high = Math.max(high, up + tall * Math.cos(tilt));
      }
    }
  }
  const view = Math.max((right - left) / aspect, (high - low) / (1 - CLEAR_TOP - CLEAR_BOTTOM));
  const middle = (left + right) / 2;
  // what it shows sits in the clear part, which is not where the lens points
  const at = (low + high) / 2 - (LENS_LIFT + (CLEAR_BOTTOM - CLEAR_TOP) / 2) * view;
  const away = -at / Math.sin(tilt);
  return { x: middle * c + away * s, z: -middle * s + away * c, view };
}

/** a camera on the move: where it is and how fast it is going. The distance
 *  is kept as a logarithm, so stepping back looks even all the way */
export type Cam = Shot & { vx: number; vz: number; vv: number };

/** eased at both ends and never past the mark. Solved rather than stepped, so
 *  a slow frame lands exactly where two quick ones would have */
export function glide(cam: Cam, to: Shot, dt: number, pace: number): Cam {
  const t = dt / 1000;
  const fade = Math.exp(-pace * t);
  const ease = (d: number, v: number) => {
    const k = v + pace * d;
    return { d: (d + k * t) * fade, v: (v - pace * k * t) * fade };
  };
  const x = ease(cam.x - to.x, cam.vx);
  const z = ease(cam.z - to.z, cam.vz);
  const v = ease(Math.log(cam.view / to.view), cam.vv);
  return { x: to.x + x.d, z: to.z + z.d, view: to.view * Math.exp(v.d), vx: x.v, vz: z.v, vv: v.v };
}

/** near enough that nobody would see it stop */
export const arrived = (cam: Cam, to: Shot) =>
  Math.hypot(cam.x - to.x, cam.z - to.z) < to.view * 0.0005 && Math.abs(cam.view / to.view - 1) < 0.0005;
