/**
 * The opening shot, as pure functions of time: one sweep over the city at a
 * constant height, then one push in on you. The camera moves once, in one
 * direction, and then holds still while the guide walks into frame.
 */

/** curtain up to camera at rest, in milliseconds */
export const OVERTURE_MS = 8600;

/** the book is put away and tonight's storeys go up; this long after, the
 *  camera steps back — and only then does anyone speak */
export const RISE_SEEN_MS = 3400;
/** the sweep keeps to a zoom stop, so the city stays pixel-crisp all the way */
export const SWEEP_VIEW = 42.9;
export const FOCUS_VIEW = 14.3;
/** the opening never travels further than this, however old the city is */
const SWEEP_MAX = 95;

/** the sweep has arrived by here, and the push in begins a little earlier,
 *  so the two read as one movement */
const SWEEP_END = 0.8;
const PUSH_START = 0.42;

/** you are already walking when the camera finds you, still far off; you stop,
 *  then turn to face it, while it is still drawing in — one thing at a time */
export const HERO_SPEED = 1.1;
const HERO_WALK_S = 5.4;
/** seconds before the camera rests: you stop, and a beat later you turn */
export const HERO_STOP_S = 1.7;
const HERO_TURN_S = 1.35;
/** the last step shortens instead of stopping dead */
const HERO_EASE_S = 0.2;

/** a walk cycle covers this much ground as drawn: feet that keep to it are
 *  planted, feet that don't are skating */
export const STRIDE = 1.1;
export const PHASE_PER_UNIT = (Math.PI * 2) / STRIDE;

type XZ = { x: number; z: number };

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const ease = (v: number) => v * v * (3 - 2 * v);
/** gentler at both ends: no felt start, no felt stop */
const glide = (v: number) => v * v * v * (v * (v * 6 - 15) + 10);

/** where the sweep begins: over the month furthest from you */
export function sweepFrom(blocks: XZ[], centreOf: (b: XZ) => XZ, hero: XZ): XZ {
  let best = hero;
  let bestD = -1;
  for (const b of blocks) {
    const c = centreOf(b);
    const d = Math.hypot(c.x - hero.x, c.z - hero.z);
    if (d > bestD) {
      bestD = d;
      best = c;
    }
  }
  if (bestD <= SWEEP_MAX) return best;
  const k = SWEEP_MAX / bestD;
  return { x: hero.x + (best.x - hero.x) * k, z: hero.z + (best.z - hero.z) * k };
}

/** the camera at `p` (0..1) of the opening */
export function overtureShot(p: number, from: XZ, hero: XZ): { x: number; z: number; view: number } {
  const s = glide(clamp01(p / SWEEP_END));
  const z = glide(clamp01((p - PUSH_START) / (1 - PUSH_START)));
  return {
    x: from.x + (hero.x - from.x) * s,
    z: from.z + (hero.z - from.z) * s,
    // in ratios, not in units: that is what a steady push looks like
    view: SWEEP_VIEW * Math.pow(FOCUS_VIEW / SWEEP_VIEW, z),
  };
}

/** the walk cycle with `d` still to go: counted back from the mark, so the last
 *  thing the feet do is come together, exactly there */
export const phaseToGo = (d: number) => Math.PI / 2 - 1e-6 - d * PHASE_PER_UNIT;

/** you, `left` seconds before the camera comes to rest: strolling west to
 *  `stop`, then turning to `front` */
export function heroAt(left: number, stop: XZ, front = Math.PI / 4): { x: number; z: number; facing: number; moving: boolean; phase: number } {
  const s = Math.min(HERO_WALK_S, Math.max(0, left - HERO_STOP_S));
  const d = HERO_SPEED * (s < HERO_EASE_S ? (s * s) / (2 * HERO_EASE_S) : s - HERO_EASE_S / 2);
  return {
    x: stop.x + d,
    z: stop.z,
    facing: left < HERO_TURN_S ? front : -Math.PI / 2,
    moving: s > 0 && s < HERO_WALK_S,
    phase: phaseToGo(d),
  };
}

/** alone on the street: ahead, left, ahead, right — from the moment you stop
 *  to wonder, not from whatever the city clock says */
export function wonderLook(sec: number): number {
  const e = sec % 3.4;
  return e < 0.9 ? 0 : e < 1.7 ? -1.35 : e < 2.1 ? 0 : e < 2.9 ? 1.35 : 0;
}

/** how far the camera will turn away from you to watch somebody arrive */
const LOOK_MAX = 11;

/**
 * Where the camera looks while the guide walks over: out at them when they
 * are far, sliding back as they come, and resting between the two of you by
 * the time they stop. Continuous in the distance, so it never jumps.
 */
export function approachFocus(guide: XZ, hero: XZ): XZ {
  const dx = guide.x - hero.x;
  const dz = guide.z - hero.z;
  const d = Math.hypot(dx, dz);
  if (d < 1e-6) return { x: hero.x, z: hero.z };
  const toward = d * (0.5 + 0.5 * ease(clamp01((d - 2.6) / 4)));
  const k = (LOOK_MAX * Math.tanh(toward / LOOK_MAX)) / d;
  return { x: hero.x + dx * k, z: hero.z + dz * k };
}

/** where the guide stops, this far from you: clear of your hat, on the
 *  paving, short of the planter */
export const MEET_GAP = 1.8;

/** the walk over: starts out of the picture (`half` is half its width, in
 *  world units) and never takes long, however wide the screen is */
export function approachWalk(half: number): { reach: number; speed: number } {
  const reach = Math.min(18, Math.max(7, half / Math.SQRT1_2 + 2));
  return { reach, speed: Math.min(2.6, Math.max(1.5, (reach - 2.3) / 5)) };
}
