/** the wheel, the balloon, the observatory and the bench: you get on where the
 *  thing is, you can always get off, and nothing jumps on the way */

import { describe, expect, it } from "vitest";
import { demoMetrics } from "../metrics";
import {
  BALLOON_SECONDS, BENCH_SECONDS, STARS_SECONDS, airborne, balloonDown, goOn, letDown, outingFrames, setOut,
  type Outing, type OutingId, type Spot,
} from "../outing";
import { planCity } from "../plan";
import { BLOCK_SPAN_X, BLOCK_SPAN_Z } from "../residents";
import {
  BALLOON_DOWN, BENCH_YOU, DOME_FRAMES, METEORS, WHEEL_TURN, balcony, balloonBetween, basket, behindBench, benchSeat, cabin, clearOfBench, domeSeen, glideAt, glideTo, meteorAt, wheelBoards, wheelSeen, type Glide,
} from "../sprites/aloft";
import { turned } from "../sprites/landmarks";
import { composeYou, DEFAULT_LOOK } from "../sprites/compose";
import { SPRITES } from "../sprites/data";

const NOW = new Date(2026, 11, 27, 14, 0).getTime();
const plan = planCity(demoMetrics(90, NOW), NOW, undefined, "2026-12-27");
const home = plan.blocks.length - 1;
const block = plan.blocks[home];
const road: Spot = { x: block.x + 4, z: block.z + BLOCK_SPAN_Z + 1.5 };
const by: Spot = { x: block.x + BLOCK_SPAN_X / 2, z: block.z + BLOCK_SPAN_Z + 0.5 };

/** the whole evening; `ask` is how long after getting on you want off again */
function evening(id: OutingId, ask?: number) {
  let o: Outing = setOut(id, plan, [], road, by, 400);
  let balloon: Glide = { from: 0, since: 0, to: 0, dur: BALLOON_DOWN };
  let on = 0;
  for (let t = 400; t < 600; t += 1 / 30) {
    balloon = glideTo(balloon, balloonDown(o, t) ? 1 : 0, t);
    const was = o.phase;
    if (ask !== undefined && o.phase === "there" && o.asked === undefined && t - o.since > ask) o = letDown(o, t);
    const r = goOn(o, plan, [], home, t, 1 / 30, balloon.to === 1 && glideAt(balloon, t) === 1);
    if (was === "wait" && r.outing.phase === "there" && id === "balloon") expect(glideAt(balloon, t)).toBe(1);
    if (was === "there" && r.outing.phase === "home") {
      if (id === "balloon") expect(glideAt(balloon, t)).toBeCloseTo(1, 2); // on the ground
      if (id === "ferris") expect(cabin(0, t, o.since).up).toBeLessThan(12); // and not at the top
      return { on, off: t, stayed: t - o.since };
    }
    if (was !== "there" && r.outing.phase === "there") on = t;
    o = r.outing;
  }
  throw new Error(`${id}: never got off`);
}

describe("places with a view", () => {
  it("each lasts as long as it should, and then you are off", () => {
    expect(evening("ferris").stayed).toBeCloseTo(WHEEL_TURN * 2, 0);
    expect(evening("balloon").stayed).toBeCloseTo(BALLOON_SECONDS, 0);
    expect(evening("observatory").stayed).toBeCloseTo(STARS_SECONDS, 0);
    expect(evening("bench").stayed).toBeCloseTo(BENCH_SECONDS, 0);
  });

  it("asked to let you down, the wheel stops for you at the bottom and the balloon lands", () => {
    for (const ask of [0.5, 5, 12, 19, 25]) expect(evening("ferris", ask).stayed).toBeLessThan(ask + WHEEL_TURN + 1);
    for (const ask of [0.5, 4, 15, 30, 40]) expect(evening("balloon", ask).stayed).toBeLessThan(ask + BALLOON_DOWN + 1);
  });

  it("only what leaves the ground keeps you", () => {
    const o = (id: OutingId): Outing => ({ id, phase: "there", at: road, path: [], speed: 2, since: 10, end: 1, facing: 0, until: 50 });
    expect((["ferris", "balloon", "rocket"] as const).every((id) => airborne(o(id), 12))).toBe(true);
    expect((["observatory", "bench", "cinema", "carousel"] as const).some((id) => airborne(o(id), 12))).toBe(false);
    expect(airborne(o("ferris"), 50)).toBe(false);
  });

  it("you get in at the bottom, go over the top, and stay in the same cabin", () => {
    const since = [...Array(100).keys()].map((i) => 400 + i / 10).find(wheelBoards)!;
    expect(cabin(0, since, since).up).toBeLessThan(12);
    expect(cabin(0, since + WHEEL_TURN / 2, since).up).toBeGreaterThan(56);
    expect(cabin(0, since + WHEEL_TURN, since)).toEqual(cabin(0, since, since));
    let last = cabin(0, since, since);
    for (let t = since; t < since + WHEEL_TURN; t += 0.05) {
      const at = cabin(0, t, since);
      expect(Math.hypot((at.x - last.x) * 15, at.up - last.up)).toBeLessThan(7);
      last = at;
      expect(SPRITES[wheelSeen(t).name]).toBeDefined();
    }
  });

  it("your place on it stays put on the screen while the camera goes round", () => {
    const across = (p: { x: number; z: number }, yaw: number) => p.x * Math.cos(yaw) - p.z * Math.sin(yaw);
    const nearer = (p: { x: number; z: number }, yaw: number) => p.x * Math.sin(yaw) + p.z * Math.cos(yaw);
    for (let rested = 0; rested < 7; rested += Math.PI / 4) {
      for (const on of [balcony(rested), basket(rested), benchSeat(rested), cabin(rested, 412, 400)]) {
        for (let by = -3.2; by < 3.2; by += 0.2) {
          const now = turned(on, by);
          expect(across(now, rested + by)).toBeCloseTo(across(on, rested), 9);
          expect(nearer(now, rested + by)).toBeCloseTo(nearer(on, rested), 9);
          expect(now.up).toBe(on.up);
        }
      }
    }
  });

  it("the balloon goes down and up without a jump, even called back half way", () => {
    let g: Glide = { from: 0, since: 0, to: 0, dur: BALLOON_DOWN };
    const free = { x: 10, y: 8.5, z: -4 };
    const down = { x: -3, z: 6 };
    expect(balloonBetween(free, down, 0)).toEqual(free);
    expect(balloonBetween(free, down, 1)).toEqual({ x: -3, y: 0, z: 6 });
    let last = free;
    for (let t = 0; t < 40; t += 1 / 30) {
      g = glideTo(g, (t > 2 && t < 7) || t > 11 ? 1 : 0, t);
      const p = balloonBetween(free, down, glideAt(g, t));
      expect(Math.hypot(p.x - last.x, p.y - last.y, p.z - last.z)).toBeLessThan(0.25);
      last = p;
    }
    expect(last.y).toBe(0);
  });

  it("everything it draws exists", () => {
    const you = outingFrames(composeYou(DEFAULT_LOOK));
    for (const n of ["hero_ride", "hero_bench", "hero_rail_E"]) expect(new Set(you[n].map((r) => r.length)).size, n).toBe(1);
    for (const n of [...DOME_FRAMES, ...METEORS, "bench", "orn_bench"]) expect(SPRITES[n], n).toBeDefined();
    for (let t = 0; t < 60; t += 0.1) {
      expect(DOME_FRAMES).toContain(domeSeen((t % 10) / 10, t).name);
      const m = meteorAt(t);
      if (m) expect(METEORS[m.step]).toBeDefined();
    }
  });
});

describe("sat on the bench, seen from all round it", () => {
  const YOU = BENCH_YOU;
  const CAT = 7;
  it("has you this side of it from the front, and the back of it this side of you from behind", () => {
    for (let a = -80; a <= 80; a += 5) for (const x of [YOU, CAT]) expect(clearOfBench((a * Math.PI) / 180, x, true)).toBeGreaterThan(0.2);
    for (let a = 125; a <= 235; a += 5) for (const x of [YOU, CAT]) expect(clearOfBench((a * Math.PI) / 180, x, false)).toBeLessThan(-0.05);
  });
  it("never has the back of it over a face: either you are this side of it, or it is your back that is seen", () => {
    for (let a = 0; a < 360; a += 1) for (const x of [YOU, CAT]) {
      const rel = (a * Math.PI) / 180;
      const pull = clearOfBench(rel, x, false);
      if (behindBench(rel)) expect(pull).toBeLessThan(0);
      else expect(pull).toBeGreaterThan(0);
    }
  });
  it("never goes further than the bench is long", () => {
    for (let a = 0; a < 360; a += 1) for (const x of [YOU, CAT]) expect(Math.abs(clearOfBench((a * Math.PI) / 180, x, true))).toBeLessThan(1.8);
  });
  it("keeps whoever sits nearer the lens in front", () => {
    for (let a = 0; a < 360; a += 1) {
      const rel = (a * Math.PI) / 180;
      const s = Math.sin(rel);
      if (Math.abs(s) < 0.4) continue;
      const at = (x: number) => (x / 15) * s + clearOfBench(rel, x, false);
      expect(s > 0 ? at(CAT) - at(YOU) : at(YOU) - at(CAT)).toBeGreaterThan(0.05);
    }
  });
});
