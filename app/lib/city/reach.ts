/**
 * Down in the street: what there is to do here. One thing at a time has an
 * arrow over it, a small one from a way off and a big one once you are beside
 * it. And where to look from, once you are on it.
 */

import { type Outing, type OutingId, type Spot, overhead } from "./outing";
import { around } from "./street";

export type Play = Spot & { id: OutingId; /** which one, when there are many */ bench?: Spot };
type Box = Spot & { half: number; tall: number };

/** the rocket and the balloon go up too far for a lens in the street: the map
 *  has those */
export const staysDown = (id: OutingId): boolean => id !== "rocket" && id !== "balloon";

/** how wide it is from its middle, how high the arrow hangs, and from how far
 *  off you are told. There are benches everywhere: those keep quiet longer */
const SIZE: Partial<Record<OutingId, { r: number; top: number; far: number }>> = {
  cinema: { r: 2, top: 3.5, far: 16 }, tram: { r: 1.6, top: 2.7, far: 12 }, carousel: { r: 1.9, top: 4.5, far: 16 },
  rocket: { r: 1, top: 4.6, far: 16 }, ferris: { r: 1.4, top: 4.5, far: 16 }, balloon: { r: 0.8, top: 1.7, far: 12 },
  observatory: { r: 1.5, top: 3.1, far: 16 }, house: { r: 1.6, top: 2.7, far: 12 },
  bench: { r: 0.5, top: 1.95, far: 5 }, bicycle: { r: 0.5, top: 1.95, far: 9 },
  swing: { r: 0.9, top: 1.95, far: 10 }, slide: { r: 0.9, top: 1.95, far: 10 }, piano: { r: 0.8, top: 1.95, far: 10 },
};
/** where the arrow hangs: over the top of it, or when that is out of the
 *  picture, as high as shows, this side of it. `shows`: whether a height does */
export function arrowAt(at: Play, yaw: number, shows: (p: Spot & { y: number }) => boolean): Spot & { y: number } {
  const { r, top } = SIZE[at.id] ?? { r: 1, top: 2 };
  let y = top;
  while (y > 1.2 && !shows({ x: at.x, y, z: at.z })) y -= 0.05;
  const out = r * Math.min(1, (top - y) / 0.5);
  return { x: at.x + Math.sin(yaw) * out, y, z: at.z + Math.cos(yaw) * out };
}
/** beside it: this far from its edge, and a little further before it is over */
const BESIDE = 2;
const STILL = 0.5;
/** another one takes over once it is nearer by this much */
const RATHER = 0.8;

export const samePlay = (a: Play, b: Play): boolean =>
  a.id === b.id && (!a.bench || (b.bench !== undefined && Math.hypot(a.bench.x - b.bench.x, a.bench.z - b.bench.z) < 0.1));

/** nothing solid on the straight way from a to b */
export function open(a: Spot, b: Spot, boxes: Box[]): boolean {
  const [dx, dz] = [b.x - a.x, b.z - a.z];
  return !boxes.some((box) => {
    if (box.tall < 1.5) return false;
    let [near, far] = [0, 1];
    for (const [d, o] of [[dx, box.x - a.x], [dz, box.z - a.z]]) {
      if (Math.abs(d) < 1e-6) {
        if (Math.abs(o) > box.half) return false;
        continue;
      }
      const [s, e] = [(o - box.half) / d, (o + box.half) / d];
      near = Math.max(near, Math.min(s, e));
      far = Math.min(far, Math.max(s, e));
    }
    return near < far;
  });
}

/**
 * The one with the arrow: the nearest you can see. `yaw`: the way from you to
 * the lens, which is `back` behind you and sees `wide` to either side for
 * every unit ahead. `was`: the one that has it now.
 */
export function nearestPlay(
  you: Spot, yaw: number, back: number, wide: number, all: Play[], boxes: Box[], was: { at: Play; near: boolean } | null,
): { at: Play; near: boolean } | null {
  const [sx, sz] = [Math.sin(yaw), Math.cos(yaw)];
  let best: { at: Play; off: number; rank: number } | null = null;
  for (const at of all) {
    const size = SIZE[at.id];
    if (!size) continue;
    const [x, z] = [at.x - you.x, at.z - you.z];
    const off = Math.hypot(x, z) - size.r;
    const own = was !== null && samePlay(at, was.at);
    if (off > size.far + (own ? 1 : 0)) continue;
    const ahead = back - x * sx - z * sz;
    // between you and the lens: the tram going by behind you, say
    if (ahead < back - (own ? 1 : 0.5)) continue;
    if (ahead < 2 || Math.abs(x * sz - z * sx) > ahead * wide) continue;
    const rank = off - (own ? RATHER : 0);
    if ((best && rank >= best.rank) || !open(you, at, boxes)) continue;
    best = { at, off, rank };
  }
  if (!best) return null;
  return { at: best.at, near: best.off < BESIDE + (was?.near && samePlay(best.at, was.at) ? STILL : 0) };
}

/** which ways the lens might look at you on it, the best first: each the way
 *  from you to the lens. `stands`: which way the thing faces; `yaw`: where the
 *  lens is now. None: it just stays behind you */
export function looks(o: Outing, spot: Spot, stands: number, yaw: number): number[] {
  const fan = (to: number, by = 0.5) => [to, to + by, to - by];
  const nearer = (a: number, b: number) => (Math.abs(around(a - yaw)) <= Math.abs(around(b - yaw)) ? [a, b] : [b, a]);
  switch (o.id) {
    case "bicycle":
    case "stroll":
      return [];
    case "bench":
      return [...fan(stands + Math.PI), stands];
    case "swing":
    case "slide":
    case "ferris":
      return nearer(stands, stands + Math.PI).flatMap((to) => fan(to, 0.4));
    case "carousel":
      return fan(Math.atan2(o.at.x - spot.x, o.at.z - spot.z));
    case "tram":
      return [(o.end * Math.PI) / 2]; // it goes the other way
    case "fireworks":
    case "aurora":
      return [o.facing + Math.PI];
    default:
      return fan(stands);
  }
}
/** how much of it may stand between you and the lens: that is part of the picture */
export const hollowOf = (id: OutingId): number =>
  ({ observatory: 2.2, tram: 3, carousel: 2.6, bench: 0.3, swing: 0.6, slide: 0.8, piano: 0.9, cinema: 0.5, ferris: 0.3 } as Partial<Record<OutingId, number>>)[id] ?? 0;
/** and how far up or down, when it is not straight ahead */
export const looksUp = (id: OutingId): number | null => (overhead(id) ? -0.2 : id === "observatory" ? -0.1 : id === "ferris" ? 0.1 : id === "bench" ? 0.26 : null);
