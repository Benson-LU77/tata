/** round the block on the bicycle, and it always goes back where it was */

import { describe, expect, it } from "vitest";
import { MOUNT, RIDE_SPEED, rideTo } from "../bicycle";
import { demoMetrics } from "../metrics";
import { planCity } from "../plan";
import { aboard, airborne, goOn, letDown, outingFrames, setOut, wayTo, type Outing, type Spot } from "../outing";
import { BLOCK_SPAN_X, BLOCK_SPAN_Z } from "../residents";
import { buildAtlas } from "../sprites/atlas";
import { RIDE_FRAMES, rideFrame } from "../sprites/bicycle";
import { composeCitizens } from "../npc";
import { composeYou, DEFAULT_LOOK } from "../sprites/compose";
import { SPRITES } from "../sprites/data";
import { type OutfitId, OUTFITS } from "../sprites/outfits";
import { composePet } from "../sprites/pet";

const NOW = new Date(2026, 11, 27, 14, 0).getTime();
const plan = planCity(demoMetrics(90, NOW), NOW, undefined, "2026-12-27");
const home = plan.blocks.length - 1;
const block = plan.blocks[home];
const park: Spot = { x: block.x + 4, z: block.z + BLOCK_SPAN_Z + 1 };
const foot: Spot = { x: park.x + 0.6, z: park.z + 0.6 };
const things = [park, { x: block.x + 12, z: block.z + BLOCK_SPAN_Z + 1.5 }];
const DT = 1 / 30;
const away = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z);
const inside = (p: Spot) => plan.lots.some((l) => Math.abs(l.x - p.x) < l.half && Math.abs(l.z - p.z) < l.half);

/** on it, from the first frame in the saddle until you are off again */
function ride(each?: (o: Outing, t: number) => Outing | void) {
  let o: Outing = { ...setOut("bicycle", plan, things, foot, foot, 0), bench: park };
  const been: Outing[] = [];
  for (let t = 0; t < 120; t += DT) {
    const r = goOn(o, plan, things, home, t, DT);
    expect(away(r.outing.at, o.at), `${t}`).toBeLessThan(0.2); // nobody jumps
    o = r.outing;
    been.push(o);
    if (o.phase === "home") return { been, o, t };
    o = each?.(o, t) ?? o;
  }
  throw new Error("never got off");
}

describe("the bicycle", () => {
  it("goes once round the block and back to where you left it", () => {
    const { been, t } = ride();
    const on = been.filter((o) => o.phase === "there");
    for (const past of [
      (p: Spot) => p.x < block.x, (p: Spot) => p.x > block.x + BLOCK_SPAN_X,
      (p: Spot) => p.z < block.z, (p: Spot) => p.z > block.z + BLOCK_SPAN_Z,
    ]) expect(on.some((o) => past(o.at))).toBe(true);
    expect(on.some((o) => inside(o.at))).toBe(false);
    expect(on.every((o) => o.bench === park)).toBe(true);
    expect(on.some((o) => o.ride?.parked && away(o.at, park) < 1e-6)).toBe(true);
    expect(t).toBeGreaterThan(15);
    expect(t).toBeLessThan(35);
  });

  it("stands still while you get on, and until you are off", () => {
    const { been } = ride((o, t) => {
      if (o.phase === "there" && t - o.since < MOUNT) expect(o.ride?.rode ?? 0).toBe(0);
    });
    const parked = been.filter((o) => o.phase === "there" && o.ride?.parked);
    expect(new Set(parked.map((o) => o.ride!.rode)).size).toBe(1);
  });

  it("rides to where you point, straight back, and only then lets you off", () => {
    const to = { x: block.x + BLOCK_SPAN_X + 1.5, z: block.z + 6 };
    let sent = false;
    const { been } = ride((o, t) => {
      if (sent || o.phase !== "there" || t - o.since < 4) return;
      sent = true;
      return rideTo(o, to, (a, b) => wayTo(plan, things.slice(1), a, b));
    });
    const after = been.slice(been.findIndex((o) => o.ride?.goal));
    const there = after.findIndex((o) => away(o.at, to) < 0.1);
    expect(there).toBeGreaterThan(0);
    expect(after[there + 5].ride!.goal).toBeNull();
    // it does not wait about over there
    expect(away(after[there + 10].at, to)).toBeGreaterThan(0.5);
    expect(after.filter((o) => o.phase === "there").every((o) => o.ride!.parked || airborne(o, 0))).toBe(true);
    expect(after.some((o) => o.ride?.parked && away(o.at, park) < 1e-6)).toBe(true);
  });

  it("asked to get off, it takes the bicycle home first", () => {
    let asked = 0;
    const { been, t } = ride((o, now) => {
      if (asked || o.phase !== "there" || now - o.since < 6) return;
      asked = now;
      return letDown(o, now);
    });
    expect(t - asked).toBeLessThan(12);
    expect(been.some((o) => o.ride?.parked && away(o.at, park) < 1e-6)).toBe(true);
    expect(aboard(been[been.length - 2])).toBe(true);
  });

  it("never goes faster than your cat can run", () => expect(RIDE_SPEED).toBeLessThan(6));
});

describe("you on it", () => {
  const looks = (Object.keys(OUTFITS) as OutfitId[]).map((outfit) => composeYou({ ...DEFAULT_LOOK, outfit }));

  it("is one drawing the width of the bicycle, whatever you wear", () => {
    for (const you of looks) {
      const all = outingFrames(you);
      for (const dir of ["E", "S", "N"] as const) {
        const names = new Set(Array.from({ length: 200 }, (_, i) => rideFrame(dir, i * 0.1)));
        expect(names.size).toBe(RIDE_FRAMES[dir]);
        for (const n of names) {
          expect(all[n], n).toBeDefined();
          expect(all[n][0].length % 2, n).toBe(1);
          expect(all[n].join("")).toMatch(/^[.0-9a-j]+$/);
        }
      }
      expect(all[rideFrame("E", 0)][0].length).toBe(SPRITES.orn_bicycle[0].length);
    }
  });

  it("the wheels turn and the feet go round", () => {
    const all = outingFrames(looks[0]);
    for (const dir of ["E", "S", "N"] as const) {
      const n = RIDE_FRAMES[dir];
      const seen = new Set(Array.from({ length: n * 20 }, (_, i) => all[rideFrame(dir, (i * 5) / n)].join("\n")));
      expect(seen.size, dir).toBe(n);
    }
  });

  it("your legs are no longer than on your feet, and you are in amber on a grey bicycle", () => {
    const rows = outingFrames(looks[0])[rideFrame("E", 0)];
    const amber = rows.flatMap((r, y) => (/[a-j]/.test(r) ? [y] : []));
    expect(amber[amber.length - 1] - amber[0] + 1).toBeLessThanOrEqual(24);
    expect(rows[rows.length - 3]).toMatch(/[4-9]/);
  });

  it("there is room for it with everything else that is drawn", () => {
    for (const you of looks) expect(() => buildAtlas({ ...you, ...outingFrames(you), ...composeCitizens(), ...composePet() })).not.toThrow();
  });
});
