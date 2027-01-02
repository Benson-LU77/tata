/** round the block on the bicycle, and it always goes back where it was */

import { describe, expect, it } from "vitest";
import { bellAt, lapOf, MOUNT, RIDE_SPEED, rideTo } from "../bicycle";
import { demoMetrics } from "../metrics";
import { planCity } from "../plan";
import { aboard, airborne, goOn, letDown, outingFrames, setOut, wayTo, type Outing, type Spot } from "../outing";
import { BLOCK_SPAN_X, BLOCK_SPAN_Z } from "../residents";
import { buildAtlas } from "../sprites/atlas";
import { HEADINGS, PEDALS, RIDE_FOOT, headed, parkedBicycle, rideFrame, ridePoses } from "../sprites/bicycle";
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
    expect(away(after[there + 20].at, to)).toBeGreaterThan(0.5);
    expect(after.filter((o) => o.phase === "there").every((o) => o.ride!.parked || airborne(o, 0))).toBe(true);
    expect(after.some((o) => o.ride?.parked && away(o.at, park) < 1e-6)).toBe(true);
  });

  it("rings its bell where you pointed, as it turns about, and does not stop for it", () => {
    const to = { x: block.x + BLOCK_SPAN_X + 1.5, z: block.z + 6 };
    let sent = false;
    const { been } = ride((o, t) => {
      if (sent || o.phase !== "there" || t - o.since < 4) return;
      sent = true;
      return rideTo(o, to, (a, b) => wayTo(plan, things.slice(1), a, b));
    });
    const first = been.findIndex((o) => o.ride?.rang != null);
    expect(away(been[first].at, to)).toBeLessThan(0.3);
    const at = been[first].ride!.rang!;
    const swings = Array.from({ length: 60 }, (_, i) => bellAt(been[first].ride!, at + i / 30));
    expect(swings[0]).not.toBeNull();
    expect(swings.filter((s, i) => i > 0 && s !== null && s !== swings[i - 1]).length).toBeGreaterThanOrEqual(5);
    expect(swings[59]).toBeNull(); // and that is enough
    for (let i = first + 1; i < first + 36; i += 1) expect(away(been[i].at, been[i - 1].at), `${i}`).toBeGreaterThan(0);
  });

  it("does not ring on an ordinary round, nor going home because you asked", () => {
    expect(ride().been.every((o) => o.ride?.rang == null)).toBe(true);
    let asked = false;
    const { been } = ride((o, now) => {
      if (asked || o.phase !== "there" || now - o.since < 6) return;
      asked = true;
      return letDown(o, now);
    });
    expect(been.every((o) => o.ride?.rang == null)).toBe(true);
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

  it("turns the way the street does, a little at a time", () => {
    const to = { x: block.x + BLOCK_SPAN_X + 1.5, z: block.z + 6 };
    let sent = false;
    const { been } = ride((o, t) => {
      if (sent || o.phase !== "there" || t - o.since < 4) return;
      sent = true;
      return rideTo(o, to, (a, b) => wayTo(plan, things.slice(1), a, b));
    });
    const on = been.filter((o) => o.ride);
    const apart = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
    let astray = 0;
    for (let i = 1; i < on.length; i += 1) {
      // never past the drawing in between, not even turning right round
      expect(apart(on[i].facing, on[i - 1].facing), `${i}`).toBeLessThan(Math.PI / 4);
      const [dx, dz] = [on[i].at.x - on[i - 1].at.x, on[i].at.z - on[i - 1].at.z];
      if (on[i].ride!.rode > 0 && on[i].ride!.parked === null && apart(on[i].facing, Math.atan2(dx, dz)) > Math.PI / 8) astray += 1;
    }
    expect(astray / 30).toBeLessThan(2.5); // seconds, in five corners and one turn about
  });

  it("stands the way it stood when you get off", () => {
    const { been } = ride();
    const on = been.filter((o) => o.ride);
    expect(Math.cos(on[on.length - 2].facing - on[0].ride!.stood)).toBeGreaterThan(0.99);
  });

  it("never goes faster than your cat can run", () => expect(RIDE_SPEED).toBeLessThan(6));
});

describe("the bicycle's drawings", () => {
  const looks = (Object.keys(OUTFITS) as OutfitId[]).map((outfit) => composeYou({ ...DEFAULT_LOOK, outfit }));
  const all = outingFrames(looks[0]);
  const ways = Array.from({ length: HEADINGS / 2 + 1 }, (_, way) => way);
  const turn = 3.6;
  const drawn = (way: number, i: number) => all[rideFrame(way, (i * turn) / PEDALS)];

  it("has one for every way round, and the left ones are the right ones in a mirror", () => {
    for (let i = -HEADINGS; i <= HEADINGS * 2; i += 1) {
      const { way, mirror } = headed((i / HEADINGS) * Math.PI * 2);
      const n = ((i % HEADINGS) + HEADINGS) % HEADINGS;
      expect(mirror ? HEADINGS - way : way).toBe(n);
      for (let k = 0; k < PEDALS; k += 1) expect(drawn(way, k)).toBeDefined();
    }
  });

  it("is one drawing, whatever you wear: you in amber, on a grey bicycle", () => {
    for (const you of looks) for (const [name, rows] of Object.entries(ridePoses(you))) {
      expect(rows.join(""), name).toMatch(/^[.0-9a-j]+$/);
      expect(rows.join("").match(/[b-j]/g)!.length, name).toBeGreaterThan(100);
      expect(new Set(rows.map((r) => r.length)).size, name).toBe(1);
    }
  });

  it("your sleeves go with your coat", () => {
    const coat = (Object.keys(OUTFITS) as OutfitId[]).indexOf("hoodie");
    const pale = (you: Record<string, string[]>) => ridePoses(you)[rideFrame(12, 0)].slice(12, 24).join("").match(/h/g)?.length ?? 0;
    expect(pale(looks[coat])).toBeLessThan(8); // two hands, and the cord of the hood
  });

  it("comes round a little at a time", () => {
    const parts = (rows: string[]) => new Set(rows.flatMap((r, y) => [...r].flatMap((ch, x) => (/[4-9]/.test(ch) ? [`${x} ${y}`] : []))));
    for (const way of ways.slice(1)) {
      const [a, b] = [parts(drawn(way - 1, 0)), parts(drawn(way, 0))];
      const near = [...b].filter((q) => {
        const [x, y] = q.split(" ").map(Number);
        for (let i = -2; i <= 2; i += 1) for (let k = -2; k <= 2; k += 1) if (a.has(`${x + i} ${y + k}`)) return true;
        return false;
      });
      expect(near.length / b.size, `${way}`).toBeGreaterThan(0.85);
    }
  });

  it("slants as the street does: the front wheel lower coming down, and higher going up", () => {
    const lowest = (rows: string[], x0: number, x1: number) => rows.reduce((low, r, y) => (/[4-9]/.test(r.slice(x0, x1)) ? y : low), 0);
    for (const [way, sign] of [[4, 1], [12, -1]]) {
      const rows = drawn(way, 0);
      expect((lowest(rows, 18, 30) - lowest(rows, 0, 12)) * sign).toBeGreaterThanOrEqual(4);
    }
  });

  it("is the same bicycle standing there, and no bigger than you can manage", () => {
    expect(SPRITES.orn_bicycle).toEqual(parkedBicycle());
    expect(SPRITES.orn_bicycle[0].length).toBeLessThanOrEqual(26);
  });

  it("your legs are no longer than on your feet, whichever way you go", () => {
    for (const way of ways) for (let i = 0; i < PEDALS; i += 1) {
      const amber = drawn(way, i).flatMap((r, y) => (/[a-j]/.test(r) ? [y] : []));
      expect(amber[amber.length - 1] - amber[0] + 1, `${way} ${i}`).toBeLessThanOrEqual(looks[0].you_S_i.length + 1);
    }
  });

  it("nothing is in front of your face", () => {
    for (const way of [0, 1, 2, 3, 4, 5, 6]) for (let i = 0; i < PEDALS; i += 1) {
      const rows = drawn(way, i);
      const top = rows.findIndex((r) => /[a-j]/.test(r));
      expect(rows.slice(top + 9, top + 12).join("")).not.toMatch(/[1-9]/);
    }
  });

  it("goes round with the pedals, a different drawing for each", () => {
    for (const way of ways) expect(new Set(Array.from({ length: PEDALS }, (_, i) => drawn(way, i).join(""))).size, `${way}`).toBeGreaterThan(PEDALS / 2 - 1);
    expect(all[rideFrame(8, 0)].length - RIDE_FOOT).toBeGreaterThan(24);
  });

  it("there is room for it with everything else that is drawn", () => {
    for (const you of looks) expect(() => buildAtlas({ ...you, ...outingFrames(you), ...composeCitizens(), ...composePet() })).not.toThrow();
  });
});

describe("setting off from the street", () => {
  const way = (a: Spot, b: Spot) => wayTo(plan, [], a, b);
  /** which way you are going, a few steps on */
  const off = (ahead?: number, faces?: number) => {
    const far = lapOf(plan, park, way, ahead, faces).find((p) => away(p, park) > 3)!;
    return Math.sign(far.x - park.x);
  };
  it("goes the way you are looking, whichever that is", () => {
    expect(off(Math.PI / 2)).toBe(1);
    expect(off(-Math.PI / 2)).toBe(-1);
  });
  it("and when the street runs across, the way it stands: no turning about", () => {
    expect(off(0, Math.PI / 2)).toBe(1);
    expect(off(0, -Math.PI / 2)).toBe(-1);
  });
});
