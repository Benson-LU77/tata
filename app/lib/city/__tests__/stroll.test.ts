/** a touch of the street: you go there, on dry land, and the yard by its gate */

import { describe, expect, it } from "vitest";
import { demoMetrics } from "../metrics";
import { planCity } from "../plan";
import { STROLL_SECONDS, YARD_SECONDS, aboard, airborne, goOn, headHome, setOut, wayTo, type Outing, type Spot } from "../outing";
import { BLOCK_SPAN_Z, roadFrom } from "../residents";
import { nearer, strollSpot } from "../stroll";
import { T_CAPE, T_GRASS, T_PATH, T_PLAZA, terrainFor } from "../terrain";
import { petStep, toysNear, type Closeness, type Pet } from "../pet";
import { capeOf, nestHome, onCape, yardAt } from "../yard";

const NOW = new Date(2026, 11, 27, 14, 0).getTime();
const cityOf = (days: number) => {
  const plan = planCity(demoMetrics(days, NOW), NOW, undefined, "2026-12-27");
  const terr = terrainFor(plan, [], true);
  const code = (p: Spot) => terr.data[Math.floor((p.z - terr.minZ) * (terr.h / terr.worldH)) * terr.w + Math.floor((p.x - terr.minX) * (terr.w / terr.worldW))];
  const land = (p: Spot) => [T_GRASS, T_PATH, T_PLAZA].includes(code(p));
  return { plan, code, land, home: plan.blocks.length - 1, block: plan.blocks[plan.blocks.length - 1] };
};
const CITIES = [1, 20, 45, 90, 240].map(cityOf);
const along = (from: Spot, path: Spot[], each: (p: Spot) => void) => {
  let a = from;
  for (const b of path) {
    const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.1));
    for (let k = 1; k <= n; k += 1) each({ x: a.x + ((b.x - a.x) * k) / n, z: a.z + ((b.z - a.z) * k) / n });
    a = b;
  }
};

describe("a touch of the street", () => {
  it("is where you go, when there is nothing in the way", () => {
    for (const { plan, land, block } of CITIES) {
      const p = { x: block.x + 5, z: block.z + BLOCK_SPAN_Z + 1.5 };
      expect(strollSpot(plan, [], p, land, true)).toEqual({ ...p, yard: false });
      const beside = strollSpot(plan, [p], p, land, true)!;
      expect(Math.hypot(beside.x - p.x, beside.z - p.z)).toBeGreaterThanOrEqual(0.9);
      expect(Math.hypot(beside.x - p.x, beside.z - p.z)).toBeLessThan(1.6);
    }
  });

  it("in the sea means the shore at hand, or nothing", () => {
    for (const { plan, land, code, block } of CITIES) {
      const south = block.z + BLOCK_SPAN_Z;
      for (let z = south; z < south + 12; z += 0.5) {
        const got = strollSpot(plan, [], { x: block.x + 9, z }, land, true);
        if (got) expect(land(got)).toBe(true);
        else expect(code({ x: block.x + 9, z })).not.toBe(T_PATH);
      }
      expect(strollSpot(plan, [], { x: block.x + 9, z: south + 30 }, () => false, true)).toBeNull();
    }
  });

  it("is a dry walk from wherever you are", () => {
    for (const { plan, land, code, block, home } of CITIES) {
      const wet: Spot[] = [];
      const from = roadFrom(plan, home, { x: block.x, z: block.z + BLOCK_SPAN_Z + 1 });
      for (const b of plan.blocks) {
        const to = strollSpot(plan, [], { x: b.x - 1.5, z: b.z + 6 }, land, true)!;
        along(from, wayTo(plan, [], from, to), (p) => {
          if (![T_GRASS, T_PATH, T_PLAZA, T_CAPE].includes(code(p))) wet.push(p);
        });
      }
      expect(wet).toEqual([]);
    }
  });
});

describe("the cat's yard", () => {
  it("is entered and left by the gate, round what stands there", () => {
    for (const { plan, land, block, home } of CITIES) {
      const cape = capeOf(plan.blocks)!;
      const nest = nestHome(plan.blocks);
      const yard = yardAt(nest, plan.blocks);
      const gate = yard.gate!;
      const from = roadFrom(plan, home, { x: block.x + 3, z: block.z + BLOCK_SPAN_Z + 1 });
      let seen = 0;
      /** steps through the fence, or through the bed */
      const wrong: unknown[] = [];
      for (let x = cape.x - 3; x <= cape.x + 3; x += 0.5) {
        for (let z = cape.z - 3; z <= cape.z + 3; z += 0.5) {
          if (!onCape(cape, x, z) || (x - gate.x) * cape.side <= 0) continue;
          const to = strollSpot(plan, [], { x, z }, land, true)!;
          expect(to?.yard, `${x},${z}`).toBe(true);
          seen += 1;
          for (const [a, path] of [[from, wayTo(plan, [], from, to)], [to, wayTo(plan, [], to, from)]] as const) {
            expect(path.length).toBeGreaterThan(2);
            let was: Spot = a;
            along(a, path, (p) => {
              if ((was.x - gate.x) * (p.x - gate.x) <= 0 && Math.abs(p.z - nest.z) < 4) {
                if (p.z <= gate.z0 + 0.3 || p.z >= yard.sign.z - 0.4) wrong.push({ ...p, to });
              }
              if (Math.hypot(p.x - nest.x, p.z - nest.z) <= 0.8) wrong.push({ ...p, to });
              was = p;
            });
          }
          // and from one end of it to the other
          const across = wayTo(plan, [], to, strollSpot(plan, [], { x: cape.x + 1.2 * cape.side, z: cape.z + 1.2 }, land, true)!);
          along(to, across, (p) => {
            if (Math.hypot(p.x - nest.x, p.z - nest.z) <= 0.8) wrong.push({ ...p, to });
          });
        }
      }
      expect(seen).toBeGreaterThan(40);
      expect(wrong).toEqual([]);
    }
  });

  it("is only grass by the sea in a city with no cat", () => {
    const { plan, land } = CITIES[2];
    const cape = capeOf(plan.blocks)!;
    expect(strollSpot(plan, [], cape, land, false)?.yard ?? false).toBe(false);
  });
});

describe("your cat, when you go in to see it", () => {
  it("comes in after you by the gate, plays, and comes out again", () => {
    for (const { plan, land, block } of CITIES) {
      const nest = nestHome(plan.blocks);
      const yard = yardAt(nest, plan.blocks);
      const gate = yard.gate!;
      const cape = capeOf(plan.blocks)!;
      const has = { yarn: true, post: true, close: 3 as Closeness };
      const street = { x: gate.x - 3.5 * cape.side, z: block.z + BLOCK_SPAN_Z - 6 };
      const lawn = strollSpot(plan, [], { x: nest.x + 1.7 * cape.side, z: nest.z + 1.9 }, land, true)!;
      let cat: Pet | null = null;
      let t = 0;
      let at: Spot = street;
      const played = new Set<string>();
      const step = (p: Spot, moving: boolean) => {
        const facing = moving ? Math.atan2(p.x - at.x, p.z - at.z) : 0;
        at = p;
        const was: Pet | null = cat;
        cat = petStep(cat, {
          you: { ...p, facing, moving }, yaw: Math.PI / 4, t, dt: 1 / 30, close: 3, abreast: true, held: false, look: null, front: false,
          toys: toysNear(p, nest, yard, has), gate, cost: () => 0,
        });
        t += 1 / 30;
        if (cat.play?.since != null) played.add(cat.play.what);
        if (was && ((was as Pet).at.x - gate.x) * (cat.at.x - gate.x) < 0) {
          expect(cat.at.z).toBeGreaterThan(gate.z0);
          expect(cat.at.z).toBeLessThan(gate.z1);
        }
      };
      const walk = (to: Spot) => {
        let o = setOut("stroll", plan, [], at, to, t);
        while (o.phase === "walk") {
          o = goOn(o, plan, [], 0, t, 1 / 30).outing;
          step(o.at, o.phase === "walk");
        }
      };
      for (let i = 0; i < 60; i += 1) step(street, false);
      walk(lawn);
      for (let i = 0; i < 30 * 45; i += 1) step(at, false);
      expect((cat!.at.x - gate.x) * cape.side).toBeGreaterThan(0);
      expect(played.size).toBe(4);
      walk(street);
      for (let i = 0; i < 90; i += 1) step(at, false);
      // back at your side, or on its way to its toys again: never left behind
      expect(Math.hypot(cat!.at.x - at.x, cat!.at.z - at.z)).toBeLessThan(7);
    }
  });
});

describe("once you are there", () => {
  const { plan, land, home, block } = CITIES[3];
  const from = { x: block.x + 4, z: block.z + BLOCK_SPAN_Z + 1.5 };
  const live = (start: Outing) => {
    let o = start;
    let there = 0;
    for (let t = 100; t < 400; t += 1 / 30) {
      const r = goOn(o, plan, [], home, t, 1 / 30);
      expect(Math.hypot(r.outing.at.x - o.at.x, r.outing.at.z - o.at.z)).toBeLessThan(0.2);
      o = r.outing;
      if (o.phase === "there") {
        there += 1 / 30;
        // on your own feet: not part of any picture, and free to go
        expect(aboard(o) || airborne(o, t)).toBe(false);
      }
      if (r.done) return there;
    }
    return NaN;
  };
  it("you stay a while and go back to your round", () => {
    const to = strollSpot(plan, [], { x: block.x + 12, z: block.z - 1.5 }, land, true)!;
    expect(live(setOut("stroll", plan, [], from, to, 100))).toBeCloseTo(STROLL_SECONDS, 0);
    const lawn = strollSpot(plan, [], capeOf(plan.blocks)!, land, true)!;
    expect(live({ ...setOut("stroll", plan, [], from, lawn, 100), stay: YARD_SECONDS })).toBeCloseTo(YARD_SECONDS, 0);
  });
  it("another touch sends you on from where you are", () => {
    let o = setOut("stroll", plan, [], from, { x: block.x + 12, z: block.z - 1.5 }, 100);
    for (let t = 100; t < 102; t += 1 / 30) o = goOn(o, plan, [], home, t, 1 / 30).outing;
    const next = setOut("stroll", plan, [], o.at, from, 102);
    expect(next.at).toEqual(o.at);
    expect(next.path[next.path.length - 1]).toEqual(from);
    expect(headHome(next, plan, [], home, 103).phase).toBe("home");
  });
});

describe("a long way off", () => {
  const path = [{ x: 50, z: 0 }, { x: 50, z: 50 }];
  const from = { x: 0, z: 0 };
  it("you were nearer all along, if nobody can tell", () => {
    const got = nearer(from, path, () => false);
    expect(got.from.x).toBeCloseTo(50);
    expect(got.from.z).toBeCloseTo(14);
    expect(got.path).toEqual([{ x: 50, z: 50 }]);
    expect(nearer(from, path, (p) => p.x < 10)).toEqual({ from, path });
    expect(nearer(from, path, (p) => p.z > 10)).toEqual({ from, path });
    expect(nearer(from, [{ x: 20, z: 0 }], () => false)).toEqual({ from, path: [{ x: 20, z: 0 }] });
  });
});
