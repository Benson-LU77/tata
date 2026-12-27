/**
 * Where you stand to talk to somebody. The city turns under a finger, so a
 * fixed distance is not enough: walk up to a person from behind and the two of
 * you are one shape on the screen. You stop beside them as the eye sees it.
 */

type XZ = { x: number; z: number };

/** how far apart the two of you read on the screen, in world units: a figure
 *  is a little over one wide, hat and all */
export const MEET_SIDE = 1.45;
/** turned until you are closer than this, you shuffle aside again */
export const MEET_CLOSE = 1.05;

const TILTS = [0, 15, -15, 30, -30, 45, -45].map((d) => (d * Math.PI) / 180);

/** how far apart two spots are across the screen */
export const across = (a: XZ, b: XZ, yaw: number) =>
  Math.abs((a.x - b.x) * Math.cos(yaw) - (a.z - b.z) * Math.sin(yaw));

/** the nearest good spot beside `them`; `cost` says what is wrong with the
 *  ground there, in steps you would rather walk */
/** right behind something tall, seen from here: whoever is talking is drawn in
 *  front of everything, and would seem to hang on the side of it */
export function behind(p: XZ, tall: XZ, yaw: number): boolean {
  const dx = p.x - tall.x;
  const dz = p.z - tall.z;
  const across = dx * Math.cos(yaw) - dz * Math.sin(yaw);
  const away = -(dx * Math.sin(yaw) + dz * Math.cos(yaw));
  return Math.abs(across) < 1.5 && away > 0 && away < 5;
}

export function meetSpot(them: XZ, you: XZ, yaw: number, cost: (p: XZ) => number = () => 0): XZ {
  let best: XZ = you;
  let bestC = Infinity;
  for (const side of [1, -1]) {
    for (const tilt of TILTS) {
      const r = MEET_SIDE * side;
      const deep = MEET_SIDE * Math.tan(tilt);
      const p = {
        x: them.x + Math.cos(yaw) * r - Math.sin(yaw) * deep,
        z: them.z - Math.sin(yaw) * r - Math.cos(yaw) * deep,
      };
      const c = Math.hypot(p.x - you.x, p.z - you.z) + Math.abs(tilt) + cost(p);
      if (c < bestC) {
        bestC = c;
        best = p;
      }
    }
  }
  return best;
}
