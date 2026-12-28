/**
 * Where the open-air cinema stands and which way it faces, so that no tower is
 * between you and the film. It faces one of the four corners the city can be
 * looked at from, straight on: the one the city opens on when it can.
 */
import type { Ground } from "./moving";
import { FLOOR_H, type Lot } from "./plan";
import { SCREEN } from "./sprites/cinema";
import { CE, SE } from "./sprites/round";

type Tower = Pick<Lot, "x" | "z" | "half" | "floors">;

/** where the camera first stands */
const OPENING = Math.PI / 4;
const CORNERS = [OPENING, -OPENING, OPENING * 3, -OPENING * 3];
/** tanks and railings on a roof */
const ROOF = 0.4;

/** does the line of sight from p run into this tower */
function blocks(l: Tower, x: number, y: number, z: number, dx: number, dy: number, dz: number): boolean {
  let from = 0;
  let to = (l.floors * FLOOR_H + ROOF - y) / dy; // over its roof from here on
  for (const [p, d, mid] of [[x, dx, l.x], [z, dz, l.z]]) {
    if (Math.abs(d) < 1e-9) {
      if (Math.abs(p - mid) >= l.half) return false;
      continue;
    }
    const [a, b] = [(mid - l.half - p) / d, (mid + l.half - p) / d];
    from = Math.max(from, Math.min(a, b));
    to = Math.min(to, Math.max(a, b));
  }
  return to > from;
}

/** how much of the screen shows from `yaw`, 0 to 1, when it faces `way`. From
 *  behind it, nothing does */
export function screenShows(lots: Tower[], at: Ground, way: number, yaw: number): number {
  if (Math.cos(yaw - way) < 0.3) return 0;
  const [s, c] = [Math.sin(way), Math.cos(way)];
  const [dx, dz] = [CE * Math.sin(yaw), CE * Math.cos(yaw)];
  // further off, no tower is high enough
  const near = lots.filter((l) => Math.abs(l.x - at.x) < 16 && Math.abs(l.z - at.z) < 16);
  let clear = 0;
  for (let i = 0; i < 7; i += 1) {
    for (let j = 0; j < 5; j += 1) {
      const a = ((i + 0.5) / 7 - 0.5) * SCREEN.w;
      const x = at.x + c * a - s * SCREEN.back;
      const z = at.z - s * a - c * SCREEN.back;
      if (!near.some((l) => blocks(l, x, SCREEN.up + ((j + 0.5) / 5) * SCREEN.h, z, dx, SE, dz))) clear += 1;
    }
  }
  return clear / 35;
}

/** nearly all of it: a corner behind a water tank is nothing to turn round for */
const ENOUGH = 0.8;
/** which way it faces on this spot */
export function screenWay(lots: Tower[], at: Ground): number {
  const shows = CORNERS.map((way) => screenShows(lots, at, way, way));
  return shows[0] >= ENOUGH ? CORNERS[0] : CORNERS[shows.indexOf(Math.max(...shows))];
}

/** the best of these spots: where the whole screen shows as the city opens, and
 *  of those the one with the most room (`room`) round it */
export function screenSpot<T extends Ground>(lots: Tower[], spots: T[], room: (s: T) => number): T | null {
  let best: T | null = null;
  let most = -1;
  for (const s of spots) {
    const score = Math.round(screenShows(lots, s, OPENING, OPENING) * 10) * 100 + room(s);
    if (score > most) [best, most] = [s, score];
  }
  return best;
}

/** where to look from, to see the film: from here when it shows from here,
 *  or else from straight in front, the short way round */
export function screenView(lots: Tower[], at: Ground, way: number, yaw: number): number {
  if (screenShows(lots, at, way, yaw) >= ENOUGH) return yaw;
  return yaw + Math.atan2(Math.sin(way - yaw), Math.cos(way - yaw));
}
