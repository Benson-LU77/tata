/**
 * Getting on and off things: one hop from where you were standing to your
 * seat, and one back down. Nobody is ever in two places a frame apart.
 */

export type Place3 = { x: number; y: number; z: number };
export type Hop = {
  /** in a seat now */
  on: boolean;
  since: number;
  from: Place3 | null;
  /** where you were drawn last */
  last: Place3 | null;
};

/** seconds in the air */
export const HOP = 0.5;
/** and to settle down into it */
export const SINK = 0.2;
/** further than this it was no step: the city was laid out afresh */
const REACH = 8;

export const grounded: Hop = { on: false, since: -Infinity, from: null, last: null };

/** where things stand this frame: a change of seat starts a hop */
export const hopStep = (h: Hop, on: boolean, t: number): Hop =>
  h.on === on ? h : { on, since: t, from: h.last, last: h.last };

/** where in the air you are on the way to `to`, or null once you are there.
 *  `toward` points at the camera: a hop leans that way, so that what you are
 *  getting onto is behind you the whole time */
export function hopAt(h: Hop, to: Place3, t: number, toward: Place3, high = 1): Place3 | null {
  const p = (t - h.since) / HOP;
  if (!h.from || p < 0 || p >= 1) return null;
  const far = Math.hypot(to.x - h.from.x, to.y - h.from.y, to.z - h.from.z);
  if (far > REACH) return null;
  const k = p * p * (3 - 2 * p);
  const up = 4 * p * (1 - p);
  const lean = up * 1.2;
  return {
    x: h.from.x + (to.x - h.from.x) * k + toward.x * lean,
    y: h.from.y + (to.y - h.from.y) * k + toward.y * lean + up * high * (0.35 + far * 0.12),
    z: h.from.z + (to.z - h.from.z) * k + toward.z * lean,
  };
}
