/**
 * Your own house, on ground of its own next to your cat's: where it stands,
 * where its door is, and how to walk round it.
 */
import type { Ground } from "./moving";
import { DOOR_X, WALLS } from "./sprites/cottage";
import { onCape, plotOf } from "./yard";

const dist = (a: Ground, b: Ground) => Math.hypot(a.x - b.x, a.z - b.z);

export type Home = Ground & { /** in the doorway */ sill: Ground; /** before the door */ step: Ground };

/** it faces south, over the cat's yard */
export function homeOf(blocks: Ground[]): Home | null {
  const land = plotOf(blocks);
  if (!land) return null;
  const at = { x: land.x + 0.25 * land.side, z: land.z - 0.35 };
  const south = at.z + WALLS.d / 2;
  return { ...at, sill: { x: at.x + DOOR_X, z: south + 0.1 }, step: { x: at.x + DOOR_X, z: south + 0.75 } };
}

/** this near to the walls, or nearer */
export const within = (home: Ground, p: Ground, room: number): boolean =>
  Math.abs(p.x - home.x) < WALLS.w / 2 + room && Math.abs(p.z - home.z) < WALLS.d / 2 + room;

/** does the straight way from a to b go through the house, `room` included? */
export function through(home: Ground, a: Ground, b: Ground, room: number, hw = WALLS.w / 2, hd = WALLS.d / 2): boolean {
  let [from, to] = [0, 1];
  for (const [p, d, mid, half] of [
    [a.x, b.x - a.x, home.x, hw + room],
    [a.z, b.z - a.z, home.z, hd + room],
  ]) {
    if (Math.abs(d) < 1e-9) {
      if (Math.abs(p - mid) >= half) return false;
      continue;
    }
    const [k0, k1] = [(mid - half - p) / d, (mid + half - p) / d];
    from = Math.max(from, Math.min(k0, k1));
    to = Math.min(to, Math.max(k0, k1));
  }
  return to - from > 1e-6;
}

const ROOM = 0.45;
/** from here to there on your own land: round the corners, and by the front
 *  step when it is the doorway you leave */
export function roundHouse(home: Home, from: Ground, to: Ground): Ground[] {
  if (within(home, from, ROOM) && dist(from, home.step) > 0.01) return [home.step, ...roundHouse(home, home.step, to)];
  if (!through(home, from, to, ROOM)) return [to];
  const [w, d] = [WALLS.w / 2 + ROOM + 0.1, WALLS.d / 2 + ROOM + 0.1];
  const corners = [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([i, j]) => ({ x: home.x + i * w, z: home.z + j * d }));
  // one way round or the other, whichever is shorter
  let best: Ground[] = [to];
  let least = Infinity;
  for (let i = 0; i < 4; i += 1) {
    for (const turn of [1, 3]) {
      const way: Ground[] = [];
      let at = from;
      let long = 0;
      for (let k = 0; k < 4; k += 1) {
        const c = corners[(i + k * turn) % 4];
        if (through(home, at, c, ROOM)) break;
        long += dist(at, c);
        way.push(c);
        at = c;
        if (through(home, c, to, ROOM)) continue;
        if (long + dist(c, to) < least) {
          least = long + dist(c, to);
          best = [...way, to];
        }
        break;
      }
    }
  }
  return best;
}

/** your ground, for your feet: in and out by the neck that joins it on */
export function homeLawn(blocks: Ground[]) {
  const home = homeOf(blocks);
  const land = plotOf(blocks);
  if (!home || !land) return null;
  const at = (out: number): Ground => ({ x: land.root + out * land.side, z: home.step.z });
  return {
    home, land,
    outside: at(-0.35),
    inside: at(1),
    has: (p: Ground) => (p.x - land.root) * land.side > 0.2 && onCape(land, p.x, p.z),
    way: (from: Ground, to: Ground) => roundHouse(home, from, to),
  };
}

/** something with walls: yours, or the cat's. `way`: where its front is */
export type Walled = Ground & { hw?: number; hd?: number; way?: number };

/** somebody near the walls on the side that shows is in front of the house,
 *  though its drawing stands as near as its nearest corner. How far towards
 *  the camera to set them; it moves nothing in the picture */
export function beforeHouse(home: Walled, p: Ground, from: number, elevation: number): number {
  const { hw = WALLS.w / 2, hd = WALLS.d / 2, way = 0 } = home;
  const yaw = from - way;
  const [s, c] = [Math.sin(yaw), Math.cos(yaw)];
  const [dx, dz] = [p.x - home.x, p.z - home.z];
  // where they are as its front faces
  const [x, z] = [dx * Math.cos(way) - dz * Math.sin(way), dx * Math.sin(way) + dz * Math.cos(way)];
  const nearest = Math.abs(s) * hw + Math.abs(c) * hd + 0.5;
  const toward = x * s + z * c;
  const across = x * c - z * s;
  if (toward > nearest || toward < -4 || Math.abs(across) > 4) return 0;
  if (through({ x: 0, z: 0 }, { x, z }, { x: x + s * 9, z: z + c * 9 }, 0, hw, hd)) return 0; // behind it
  // beside it: behind, if they are further off than the corner on that side
  const beside = Math.sign(across);
  if (Math.abs(across) >= Math.abs(c) * hw + Math.abs(s) * hd &&
    toward < beside * (hw * s * Math.sign(c) - hd * c * Math.sign(s))) return 0;
  // who is nearer stays nearer
  return (nearest - toward) * Math.cos(elevation) + 0.06 + (toward + 4) * 0.03;
}

/* ---------- going in ---------- */

/** seconds from the step to out of sight */
export const GOING_IN = 0.7;
/** where you are on the way in, `age` seconds after you got to the step */
export function goingIn(home: Home, age: number): Ground {
  const k = Math.max(0, Math.min(1, (age - 0.15) / (GOING_IN - 0.15)));
  return { x: home.step.x, z: home.step.z + (home.sill.z - home.step.z) * k };
}
/** the door is open while there is somebody in it */
export const inDoorway = (home: Home, p: Ground): boolean => Math.abs(p.x - home.sill.x) < 0.35 && p.z > home.sill.z - 0.05 && p.z < home.step.z + 0.05;
