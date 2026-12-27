import { describe, expect, it } from "vitest";
import { CHASE_MAX_S, chaseStep, idleChase } from "../chase";
import type { ChaseState } from "../chase";
import type { CityPlan } from "../plan";
import { creaturesFor, poseAt } from "../residents";

const cityOf = (months: number) =>
  ({
    blocks: Array.from({ length: months }, (_, i) => ({ x: (i % 4) * 30, z: Math.floor(i / 4) * 27, month: `m${i}` })),
    lots: [],
    bounds: { minX: 0, maxX: 120, minZ: 0, maxZ: 80 },
  }) as unknown as CityPlan;

/** the render loop in miniature: everyone on their own clock, the chase
 *  only ever hurrying a clock along */
function run(months: number, notes: number, seconds: number, dt = 1 / 30) {
  const plan = cityOf(months);
  const cast = creaturesFor(plan, notes, { cats: notes < 8 ? 1 : 0, birds: 0, dogs: 1 });
  const dog = cast.find((c) => c.kind === "dog")!;
  const cats = cast.filter((c) => c.kind === "cat");
  const shifts = new Map<string, number>();
  const at = (c: typeof dog, t: number) => poseAt(c, plan, t + (shifts.get(c.key) ?? 0));
  let state: ChaseState = idleChase;
  let last = [dog, ...cats].map((c) => at(c, 0));
  const out = { chases: 0, chasing: 0, longest: 0, fastest: 0, startGap: 0, nearest: Infinity };
  let since = 0;
  for (let t = dt; t < seconds; t += dt) {
    const poses = [dog, ...cats].map((c) => at(c, t));
    poses.forEach((p, i) => {
      out.fastest = Math.max(out.fastest, Math.hypot(p.x - last[i].x, p.z - last[i].z) / dt);
    });
    last = poses;
    const was = state.prey;
    const step = chaseStep(state, { c: dog, p: poses[0] }, cats.map((c, i) => ({ c, p: poses[i + 1] })), t, dt);
    state = step.state;
    for (const [key, gain] of step.gains) shifts.set(key, (shifts.get(key) ?? 0) + gain);
    if (state.prey) {
      const prey = poses[1 + cats.findIndex((c) => c.key === state.prey)];
      const gap = Math.hypot(prey.x - poses[0].x, prey.z - poses[0].z);
      out.nearest = Math.min(out.nearest, gap);
      if (!was) {
        out.chases += 1;
        since = t;
        out.startGap = Math.max(out.startGap, gap);
      }
      out.chasing += dt;
      out.longest = Math.max(out.longest, t - since);
    }
  }
  return out;
}

describe("the dog and the cat", () => {
  it("live on one street and go round it the same way, however old the city", () => {
    for (const months of [1, 2, 5, 12, 24]) {
      const cast = creaturesFor(cityOf(months), 40, { cats: 0, birds: 0, dogs: 1 });
      const dog = cast.find((c) => c.kind === "dog")!;
      expect(cast.some((c) => c.kind === "cat" && c.block === dog.block), `${months}`).toBe(true);
    }
  });

  it("chase now and then, from close by, and never for long", () => {
    for (const [months, notes] of [[1, 3], [1, 20], [5, 60], [12, 200]]) {
      const r = run(months, notes, 600);
      const label = `${months} months, ${notes} notes: ${JSON.stringify(r)}`;
      expect(r.chases, label).toBeGreaterThanOrEqual(2);
      expect(r.chasing / 600, label).toBeLessThan(0.25);
      expect(r.longest, label).toBeLessThanOrEqual(CHASE_MAX_S + 0.1);
      expect(r.startGap, label).toBeLessThan(8);
      expect(r.nearest, label).toBeGreaterThan(1); // never on top of it
    }
  });

  it("never teleport: nobody covers more ground than a run can", () => {
    for (const [months, notes] of [[1, 3], [5, 60], [12, 200]]) {
      expect(run(months, notes, 600).fastest).toBeLessThan(5);
    }
  });
});
