/** a finger held down in the street: you keep walking, and never where you could not */

import { describe, expect, it } from "vitest";
import { homeLawn, within } from "../home";
import { demoMetrics } from "../metrics";
import type { Spot } from "../outing";
import { planCity } from "../plan";
import { BLOCK_SPAN_Z } from "../residents";
import { steer, strideSpeed } from "../street";
import { stepOn, treads, type Round } from "../stroll";
import { T_GRASS, T_PATH, T_PLAZA, terrainFor } from "../terrain";
import { capeOf, nestHome, onCape, yardAt } from "../yard";

const NOW = new Date(2026, 11, 27, 14, 0).getTime();
const cityOf = (days: number) => {
  const plan = planCity(demoMetrics(days, NOW), NOW, undefined, "2026-12-27");
  const terr = terrainFor(plan, [], true);
  const land = (p: Spot) =>
    [T_GRASS, T_PATH, T_PLAZA].includes(terr.data[Math.floor((p.z - terr.minZ) * (terr.h / terr.worldH)) * terr.w + Math.floor((p.x - terr.minX) * (terr.w / terr.worldW))]);
  return { plan, land, block: plan.blocks[plan.blocks.length - 1] };
};
const CITIES = [20, 90, 240].map(cityOf);
const walk = (from: Spot, way: number, may: (a: Spot, b: Spot) => boolean, far: number, each: (p: Spot) => void = () => {}) => {
  let at = from;
  for (let d = 0; d < far; d += 0.1) {
    const to = stepOn(at, way, 0.1, may);
    if (!to) break;
    each((at = to));
  }
  return at;
};

describe("a finger held down", () => {
  it("never takes you into a building or the sea, whichever way you look", () => {
    for (const { plan, land, block } of CITIES) {
      const may = treads(plan, [], land, true);
      const from = { x: block.x + 5, z: block.z + BLOCK_SPAN_Z + 1.5 };
      for (let k = 0; k < 24; k += 1)
        walk(from, (k / 24) * 2 * Math.PI, may, 60, (p) => {
          expect(plan.lots.some((l) => Math.max(Math.abs(l.x - p.x), Math.abs(l.z - p.z)) < l.half + 0.35)).toBe(false);
          const own = homeLawn(plan.blocks)!.has(p) || onCape(capeOf(plan.blocks)!, p.x, p.z);
          expect(land(p) || own).toBe(true);
        });
    }
  });

  it("goes along a wall, and stops square up against one", () => {
    const wall = (_: Spot, to: Spot) => to.x < 1;
    const slid = walk({ x: 0, z: 0 }, Math.PI / 4, wall, 6);
    expect(slid.x).toBeLessThan(1);
    expect(slid.z).toBeGreaterThan(3);
    const met = walk({ x: 0, z: 0 }, Math.PI / 2, wall, 60);
    expect(met.x).toBeGreaterThan(0.85);
    expect(Math.abs(met.z)).toBeLessThan(0.3);
    expect(stepOn({ x: 0.999, z: 0 }, Math.PI / 2, 0.1, wall)).toBeNull();
  });

  it("goes round whatever is dead ahead, if there is a way past it", () => {
    for (const r of [0.6, 0.8, 2]) {
      const may = (_: Spot, to: Spot) => Math.hypot(to.x - 4, to.z) >= r;
      for (let k = 0; k < 16; k += 1) {
        const way = Math.PI / 2;
        const end = walk({ x: 0, z: (k - 8) * 0.05 }, way, may, 12);
        expect(end.x).toBeGreaterThan(5);
      }
    }
  });

  it("goes round a tree, and out of one it finds itself in", () => {
    const { plan, land, block } = CITIES[1];
    const from = { x: block.x + 3, z: block.z + BLOCK_SPAN_Z + 1.5 };
    const tree: Round = { x: from.x + 2, z: from.z + 0.1, r: 0.6 };
    const may = treads(plan, [tree], land, true);
    let near = Infinity;
    const end = walk(from, Math.PI / 2, may, 6, (p) => { near = Math.min(near, Math.hypot(p.x - tree.x, p.z - tree.z)); });
    expect(near).toBeGreaterThanOrEqual(0.599);
    expect(end.x).toBeGreaterThan(tree.x + 1);
    expect(walk({ x: tree.x + 0.1, z: tree.z }, Math.PI / 2, may, 3).x).toBeGreaterThan(tree.x + 2);
  });

  it("comes into the cat's yard and onto your land by the way in, and no other", () => {
    for (const { plan, land } of CITIES) {
      const may = treads(plan, [], land, true);
      const cape = capeOf(plan.blocks)!;
      const gate = yardAt(nestHome(plan.blocks), plan.blocks).gate!;
      const way = (cape.side * Math.PI) / 2;
      const inYard = (p: Spot) => (p.x - gate.x) * cape.side > 0.3;
      expect(inYard(walk({ x: gate.x - 1.5 * cape.side, z: gate.z0 + 0.6 }, way, may, 3))).toBe(true);
      expect(inYard(walk({ x: gate.x - 1.5 * cape.side, z: gate.z0 - 1.2 }, way, may, 1.6))).toBe(false);
      const mine = homeLawn(plan.blocks)!;
      const at = walk(mine.outside, (mine.land.side * Math.PI) / 2, may, 8, (p) => expect(within(mine.home, p, 0.4)).toBe(false));
      expect(mine.has(at)).toBe(true);
      // and out again
      expect(mine.has(walk(mine.inside, (-mine.land.side * Math.PI) / 2, may, 3))).toBe(false);
    }
  });

  it("turns the way the finger goes, and not for a finger that trembles", () => {
    expect(Math.abs(steer(8))).toBe(0);
    expect(steer(60)).toBeLessThan(0); // to the right: yaw runs the other way
    expect(steer(-60)).toBeCloseTo(-steer(60));
    expect(Math.abs(steer(400))).toBeCloseTo(Math.abs(steer(90)));
    expect(strideSpeed(0)).toBe(2);
    expect(strideSpeed(9)).toBeGreaterThan(3);
  });
});
