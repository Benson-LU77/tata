/**
 * Where you go when somebody touches the street: that spot, or the clear one
 * nearest to it. The way there is the same as on any other errand.
 */
import type { CityPlan } from "./plan";
import { homeLawn, within } from "./home";
import { capeOf, nestHome, onCape, yardAt } from "./yard";

type Spot = { x: number; z: number };

const dist = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z);
/** how near the line from a to b comes to p */
const passes = (a: Spot, b: Spot, p: Spot): number => {
  const l = dist(a, b);
  const k = l < 1e-9 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * (b.x - a.x) + (p.z - a.z) * (b.z - a.z)) / (l * l)));
  return dist(p, { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k });
};

/** the cat's yard, as far as your feet are concerned */
function lawnOf(plan: CityPlan) {
  const cape = capeOf(plan.blocks);
  if (!cape) return null;
  const nest = nestHome(plan.blocks);
  const yard = yardAt(nest, plan.blocks);
  const gate = yard.gate!;
  const z = gate.z0 + 0.6; // clear of the post with the sign on it
  /** things to go round, and how wide: the bed, the bowl, the yarn, the post */
  const round: [Spot, number][] = [[nest, 0.95], [yard.bowl, 0.6], [yard.yarn, 0.5], [yard.post, 0.6]];
  return {
    cape, yard, round,
    outside: { x: gate.x - 1.7 * cape.side, z },
    inside: { x: gate.x + 0.6 * cape.side, z },
    /** past the fence, on that land */
    has: (p: Spot) => (p.x - gate.x) * cape.side > 0 && onCape(cape, p.x, p.z),
    clear: (a: Spot, b: Spot) => round.every(([o, r]) => passes(a, b, o) >= Math.min(r, dist(a, o), dist(b, o)) - 1e-6),
  };
}

/** in and out of the yard is by its gate, and of your own ground by its neck.
 *  `road` finds the way anywhere else */
export function throughGate(plan: CityPlan, from: Spot, to: Spot, road: (from: Spot, to: Spot) => Spot[]): Spot[] {
  const yard = lawnOf(plan);
  const lawns = [
    ...(yard ? [{ ...yard, way: (a: Spot, b: Spot) => (b === yard.inside || a === yard.inside || yard.clear(a, b) ? [b] : [yard.inside, b]) }] : []),
    ...[homeLawn(plan.blocks)].filter((l) => l !== null),
  ];
  const a = lawns.find((l) => l.has(from));
  const b = lawns.find((l) => l.has(to));
  if (a && a === b) return a.way(from, to);
  return [
    ...(a ? [...a.way(from, a.inside), a.outside] : []),
    ...road(a?.outside ?? from, b?.outside ?? to),
    ...(b ? [b.inside, ...b.way(b.inside, to)] : []),
  ];
}

/** the clear spot nearest to a touch, or none: that was the open sea */
export function strollSpot(
  plan: CityPlan, things: Spot[], at: Spot,
  /** what the ground is there: solid, and on the way to somewhere */ land: (p: Spot) => boolean, yard: boolean,
): (Spot & { yard: boolean }) | null {
  const lawn = yard ? lawnOf(plan) : null;
  if (lawn?.has(at)) {
    const { cape, round, inside } = lawn;
    const { mat } = lawn.yard;
    let best: Spot | null = null;
    for (let x = cape.x - cape.rx; x <= cape.x + cape.rx; x += 0.2) {
      for (let z = cape.z - cape.rz; z <= cape.z + cape.rz; z += 0.2) {
        const p = { x, z };
        if (best && dist(p, at) >= dist(best, at)) continue;
        if ((x - inside.x) * cape.side < -0.05) continue;
        if (![[0.5, 0], [-0.5, 0], [0, 0.5], [0, -0.5]].every(([i, j]) => onCape(cape, x + i, z + j))) continue;
        if (round.some(([o, r]) => dist(o, p) < r + 0.1)) continue;
        if (Math.abs(x - mat.x) < mat.hw + 0.2 && Math.abs(z - mat.z) < mat.hd + 0.1) continue; // that is taken
        if (lawn.clear(inside, p)) best = p;
      }
    }
    return best && { ...best, yard: true };
  }
  const mine = yard ? homeLawn(plan.blocks) : null;
  if (mine?.has(at)) {
    const { land: plot, home, inside } = mine;
    let best: Spot | null = null;
    for (let x = plot.x - plot.rx; x <= plot.x + plot.rx; x += 0.2) {
      for (let z = plot.z - plot.rz; z <= plot.z + plot.rz; z += 0.2) {
        const p = { x, z };
        if ((best && dist(p, at) >= dist(best, at)) || (x - inside.x) * plot.side < -0.05 || within(home, p, 0.6)) continue;
        if ([[0.5, 0], [-0.5, 0], [0, 0.5], [0, -0.5]].every(([i, j]) => onCape(plot, x + i, z + j))) best = p;
      }
    }
    return best && { ...best, yard: true };
  }
  const good = (p: Spot) =>
    [[0, 0], [0.4, 0], [-0.4, 0], [0, 0.4], [0, -0.4]].every(([i, j]) => land({ x: p.x + i, z: p.z + j })) &&
    !(lawn?.has(p) ?? false) &&
    !(mine?.has(p) ?? false) &&
    !plan.lots.some((l) => Math.max(Math.abs(l.x - p.x), Math.abs(l.z - p.z)) < l.half + 0.4) &&
    !things.some((o) => dist(o, p) < 0.9);
  // a finger in the water means the shore, if there is one at hand
  const reach = land(at) ? 6 : 2;
  for (let r = 0; r <= reach; r += 0.3) {
    const n = Math.max(1, Math.round((r * 2 * Math.PI) / 0.4));
    for (let k = 0; k < n; k += 1) {
      const a = (k / n) * 2 * Math.PI;
      const p = { x: at.x + Math.sin(a) * r, z: at.z + Math.cos(a) * r };
      if (good(p)) return { ...p, yard: false };
    }
  }
  return null;
}

/** a long way off, out of the picture: you were nearer all along. Nothing
 *  that shows ever jumps */
export function nearer(from: Spot, path: Spot[], shows: (p: Spot) => boolean, keep = 36): { from: Spot; path: Spot[] } {
  const all = [from, ...path];
  let left = path.reduce((sum, p, i) => sum + dist(all[i], p), 0);
  if (left <= keep || shows(from)) return { from, path };
  for (let i = 0; i < path.length; i += 1) {
    const d = dist(all[i], path[i]);
    if (left - d <= keep) {
      const k = (left - keep) / d;
      const at = { x: all[i].x + (path[i].x - all[i].x) * k, z: all[i].z + (path[i].z - all[i].z) * k };
      return shows(at) ? { from, path } : { from: at, path: path.slice(i) };
    }
    left -= d;
  }
  return { from, path };
}
