/**
 * The dog sees a cat ahead on its own street and runs after it for a bit.
 *
 * Nobody ever leaves their round: a chase only hurries the two clocks, the
 * same personal time-shift a conversation leaves behind. So there is nothing
 * to jump to and nothing to come back from, and the feet keep to the ground
 * by themselves. (It used to put the dog on the cat's round every minute,
 * wherever that was: across the city in one frame, and back again.)
 */

import type { Creature, Pose } from "./residents";
import { paceOf } from "./residents";

export type ChaseState = { prey: string | null; since: number; restUntil: number };
export const idleChase: ChaseState = { prey: null, since: 0, restUntil: 0 };

/** a chase is over by now, caught up or not */
export const CHASE_MAX_S = 7;
/** and the dog has other things to do for this long */
const REST_S = 25;
/** how far up the street a cat is worth running for, in world units */
const SIGHT = 7;
/** a frightened cat, and the fastest the dog will go to keep up with it */
const CAT_RUN = 2.3;
const DOG_RUN = 3.4;
/** the dog settles this far behind: at its tail, never on top of it */
const HEEL = 2.2;

type Walker = { c: Creature; p: Pose };

const gapOf = (a: Pose, b: Pose) => Math.hypot(b.x - a.x, b.z - a.z);

/** in plain view up the same side of the block, both of them walking it */
function ahead(dog: Walker, cat: Walker): boolean {
  if (cat.c.block !== dog.c.block || !cat.p.moving || !dog.p.moving) return false;
  if (Math.cos(cat.p.facing - dog.p.facing) < 0.9) return false;
  const along = (cat.p.x - dog.p.x) * Math.sin(dog.p.facing) + (cat.p.z - dog.p.z) * Math.cos(dog.p.facing);
  return along > HEEL && gapOf(dog.p, cat.p) < SIGHT;
}

/** one frame of it; `gains` are seconds to add to each one's clock */
export function chaseStep(
  state: ChaseState,
  dog: Walker,
  cats: Walker[],
  t: number,
  dt: number,
): { state: ChaseState; gains: [string, number][] } {
  if (state.prey === null) {
    if (t < state.restUntil) return { state, gains: [] };
    const cat = cats.find((k) => ahead(dog, k));
    return { state: cat ? { ...state, prey: cat.c.key, since: t } : state, gains: [] };
  }
  const cat = cats.find((k) => k.c.key === state.prey);
  // it sat down, or got away, or that will do for now
  if (!cat || !cat.p.moving || t - state.since >= CHASE_MAX_S || gapOf(dog.p, cat.p) > SIGHT + 2) {
    return { state: { prey: null, since: 0, restUntil: t + REST_S }, gains: [] };
  }
  const speed = Math.min(DOG_RUN, Math.max(1, CAT_RUN + (gapOf(dog.p, cat.p) - HEEL) * 1.2));
  return {
    state,
    gains: [
      [cat.c.key, (CAT_RUN / paceOf(cat.c) - 1) * dt],
      [dog.c.key, (speed / paceOf(dog.c) - 1) * dt],
    ],
  };
}
