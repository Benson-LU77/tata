import { describe, expect, it } from "vitest";
import { composeCitizens } from "../npc";
import type { CityPlan } from "../plan";
import { creaturesFor, poseAt, strideOf, walkFrame } from "../residents";
import { SPRITES } from "../sprites/data";

const plan = {
  blocks: [{ x: 0, z: 0, month: "2026-01" }, { x: 30, z: 0, month: "2026-02" }],
  lots: [],
  bounds: { minX: 0, maxX: 60, minZ: 0, maxZ: 20 },
} as unknown as CityPlan;
const cast = creaturesFor(plan, 100, { cats: 0, birds: 0, dogs: 2 }).filter((c) => c.kind !== "bird");
const art: Record<string, string[]> = { ...SPRITES, ...composeCitizens() };
const beats = [0.1, 1.7, 3.3, 4.9]; // one phase in each quarter of the cycle

describe("the walk", () => {
  it("never sits a cat down mid-stride: its idle drawing is the sit", () => {
    expect(beats.map((p) => walkFrame("cat", true, p))).toEqual(["a", "p", "b", "p"]);
    expect(walkFrame("cat", false, 1.7)).toBe("i");
  });

  it("has a drawing for every beat, the size of the strides beside it", () => {
    for (const kind of ["cat", "dog"] as const) {
      for (const dir of ["S", "E", "N"]) {
        const strides = art[`${kind}_${dir}_a`];
        for (const p of beats) {
          const rows = art[`${kind}_${dir}_${walkFrame(kind, true, p)}`];
          expect(rows, `${kind}_${dir}`).toBeDefined();
          expect(rows[0].length).toBe(strides[0].length);
          expect(Math.abs(rows.length - strides.length)).toBeLessThanOrEqual(1);
        }
      }
    }
    for (const p of beats) expect(art[`npc0_E_${walkFrame("person", true, p)}`]).toBeDefined();
  });

  it("flicks a sitting cat's tail without moving the cat", () => {
    for (const dir of ["S", "E"]) {
      const sit = art[`cat_${dir}_i`];
      const flick = art[`cat_${dir}_f`];
      expect(flick.map((r) => r.length)).toEqual(sit.map((r) => r.length));
      expect(flick).not.toEqual(sit);
    }
  });

  it("keeps every walker's feet to the ground they cover", () => {
    for (const c of cast) {
      let checked = 0;
      for (let t = 0; t < 120; t += 0.5) {
        const a = poseAt(c, plan, t);
        const b = poseAt(c, plan, t + 0.05);
        if (!a.moving || !b.moving || a.facing !== b.facing) continue;
        const walked = Math.hypot(b.x - a.x, b.z - a.z);
        expect(((b.phase - a.phase) / (Math.PI * 2)) * strideOf(c.kind), c.key).toBeCloseTo(walked, 5);
        checked += 1;
      }
      expect(checked, c.key).toBeGreaterThan(20);
    }
  });
});
