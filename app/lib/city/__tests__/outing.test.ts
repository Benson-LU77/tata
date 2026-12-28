/** an evening out: you get there on foot, you fit in, and you come home */

import { describe, expect, it } from "vitest";
import { demoMetrics } from "../metrics";
import { planCity } from "../plan";
import { FILM_SECONDS, GAZE_SECONDS, airborne, carried, goOn, headHome, letDown, outingFrames, setOut, wayTo, type Outing, type Spot } from "../outing";
import { BLOCK_SPAN_X, BLOCK_SPAN_Z, roadFrom } from "../residents";
import { composeYou, DEFAULT_LOOK } from "../sprites/compose";
import { fireworksOn, tramAt, tramLine } from "../sprites/landmarks";
import { FLIGHT, RIDE_SECONDS, TOUCHDOWN, flightFrom, rocketAt } from "../sprites/turning";

const NOW = new Date(2026, 11, 27, 14, 0).getTime();
const plan = planCity(demoMetrics(90, NOW), NOW, undefined, "2026-12-27");
const home = plan.blocks.length - 1;
const block = plan.blocks[home];
const road: Spot = { x: block.x + 4, z: block.z + BLOCK_SPAN_Z + 1.5 };

const inside = (p: Spot) => plan.lots.some((l) => Math.abs(l.x - p.x) < l.half && Math.abs(l.z - p.z) < l.half);

/** live it through, a frame at a time */
function live(start: Outing, from: number, seconds: number, each?: (o: Outing, t: number) => void) {
  let o = start;
  const phases: string[] = [o.phase];
  for (let t = from; t < from + seconds; t += 1 / 30) {
    const r = goOn(o, plan, [], home, t, 1 / 30);
    // nobody jumps: aboard you go as fast as the tram does
    expect(Math.hypot(r.outing.at.x - o.at.x, r.outing.at.z - o.at.z)).toBeLessThan(0.2);
    o = r.outing;
    if (phases[phases.length - 1] !== o.phase) phases.push(o.phase);
    each?.(o, t);
    if (r.done) return { o, phases, t, done: true };
  }
  return { o, phases, t: from + seconds, done: false };
}

describe("an evening out", () => {
  it("finds a way across town that goes through no building", () => {
    for (const b0 of plan.blocks) {
      for (const to of [
        { x: b0.x + BLOCK_SPAN_X + 1.5, z: b0.z - 1.5 },
        { x: b0.x - 1.5, z: b0.z + 7 },
      ]) {
        const path = wayTo(plan, [], road, to);
        expect(path[path.length - 1]).toEqual(to);
        if (b0 !== block) expect(path.length).toBeGreaterThan(1); // a way was found, not a beeline
        let a = road;
        for (const b of path) {
          for (let k = 0; k <= 60; k += 1) {
            expect(inside({ x: a.x + ((b.x - a.x) * k) / 60, z: a.z + ((b.z - a.z) * k) / 60 })).toBe(false);
          }
          a = b;
        }
      }
    }
  });

  it("lets you off the rocket the moment it is down, and not before", () => {
    const o: Outing = { id: "rocket", phase: "there", at: road, path: [], speed: 2, since: 500, end: 1, facing: 0 };
    for (let s = 0; s < FLIGHT; s += 0.25) {
      if (rocketAt(500 + s, 500).up > 0) expect(airborne(o, 500 + s), `${s}s`).toBe(true);
    }
    expect(airborne(o, 500 + TOUCHDOWN - 0.1)).toBe(true);
    expect(airborne(o, 500 + TOUCHDOWN)).toBe(false);
    expect(airborne({ ...o, phase: "home" }, 501)).toBe(false);
  });

  it("the city laid out afresh takes you along, or turns you back", () => {
    const o: Outing = { id: "rocket", phase: "there", at: road, path: [], speed: 2, since: 500, end: 1, facing: 0 };
    expect(carried(o, { x: 0, z: 0 }, plan, [], home, 505)).toBe(o);
    // aboard: still aboard, on the same clock, where the thing stands now
    expect(carried(o, { x: 3, z: -6 }, plan, [], home, 505)).toEqual({ ...o, at: { x: road.x + 3, z: road.z - 6 } });
    // on the way: it is not there any more
    const back = carried({ ...o, phase: "walk", path: [{ x: 0, z: 0 }] }, { x: 3, z: 0 }, plan, [], home, 505);
    expect(back.phase).toBe("home");
    expect(back.at).toEqual(road);
    // looking up at the sky moves for nobody
    const gaze: Outing = { ...o, id: "fireworks" };
    expect(carried(gaze, { x: 3, z: 0 }, plan, [], home, 505)).toBe(gaze);
  });

  it("two turns on a horse, a trip into space, a while under the lights", () => {
    const by = { x: block.x + BLOCK_SPAN_X / 2, z: block.z + BLOCK_SPAN_Z + 0.5 };
    const there = (id: "carousel" | "rocket" | "aurora", from: number) => {
      let on = 0;
      const r = live(setOut(id, plan, [], road, by, from), from, 200, (o) => { if (o.phase === "there") on += 1 / 30; });
      expect(r.done).toBe(true);
      return { ...r, on };
    };
    const ride = there("carousel", 0);
    expect(ride.phases).toEqual(["walk", "there", "home"]);
    expect(Math.abs(ride.on - RIDE_SECONDS)).toBeLessThan(0.2);
    const flight = there("rocket", 0);
    expect(flight.phases).toEqual(["walk", "wait", "there", "home"]);
    expect(Math.abs(flight.on - FLIGHT)).toBeLessThan(0.2);
    const gaze = there("aurora", 0);
    expect(gaze.phases).toEqual(["there", "home"]);
    expect(Math.abs(gaze.on - GAZE_SECONDS)).toBeLessThan(0.2);
  });

  it("nobody boards a rocket that is out", () => {
    let o = setOut("rocket", plan, [], road, road, 80);
    expect(flightFrom(80, null)).not.toBeNull();
    for (let t = 80; !airborne(o, t); t += 1 / 30) {
      o = goOn(o, plan, [], home, t, 1 / 30).outing;
      if (airborne(o, t)) expect(flightFrom(t, null)).toBeNull();
    }
  });

  it("the pictures: there, one programme, and home", () => {
    const seat = { x: block.x - 1.5, z: block.z + 2 };
    let sat = 0;
    const r = live(setOut("cinema", plan, [], road, seat, 0), 0, 200, (o) => { if (o.phase === "there") sat += 1 / 30; });
    expect(r.phases).toEqual(["walk", "there", "home"]);
    expect(r.done).toBe(true);
    expect(sat).toBeGreaterThan(FILM_SECONDS - 1);
    expect(r.o.at).toEqual(roadFrom(plan, home, r.o.at));
  });

  it("the tram: on at one end, off at the other, never while it moves", () => {
    for (const t0 of [0, 7, 13, 19, 31, 44]) {
      const line = tramLine(block);
      let prev = "walk";
      const r = live(setOut("tram", plan, [], road, road, t0), t0, 200, (o, t) => {
        if (o.phase !== prev && (o.phase === "there" || prev === "there")) expect(Math.abs(tramAt(t))).toBeCloseTo(1, 5);
        // you go with the car: past its nose at either stop, and never on the rails
        if (o.phase === "there") expect(Math.sign(o.at.x - line.mid)).toBe(Math.sign(tramAt(t)) || 1);
        if (o.phase === "wait") expect(Math.abs(o.at.x - line.mid)).toBeGreaterThan(line.reach + 2);
        if (o.phase === "wait" || o.phase === "there") expect(Math.abs(o.at.z - line.z)).toBeGreaterThan(0.6);
        prev = o.phase;
      });
      expect(r.phases).toEqual(["walk", "wait", "there", "home"]);
      expect(r.done).toBe(true);
    }
  });

  it("the tram lets nobody off between its stops", () => {
    let o = setOut("tram", plan, [], road, road, 0);
    let t = 0;
    for (; o.phase !== "there" || Math.abs(tramAt(t)) === 1; t += 1 / 30) {
      if (o.phase !== "there") expect(airborne(o, t)).toBe(false);
      o = goOn(o, plan, [], home, t, 1 / 30).outing;
    }
    expect(airborne(o, t)).toBe(true);
    // you say so, it hears you, and you are still on it
    o = letDown(o, t);
    expect(o.asked).toBe(t);
    for (; o.phase === "there"; t += 1 / 30) o = goOn(o, plan, [], home, t, 1 / 30).outing;
    expect(Math.abs(tramAt(t - 1 / 30))).toBeCloseTo(1, 5);
    expect(airborne(o, t)).toBe(false);
  });

  it("waits for the tram on the side of the rails you are seen from", () => {
    const line = tramLine(block);
    for (const side of [-1, 1]) {
      const o = setOut("tram", plan, [], road, { x: line.mid, z: line.z + side }, 0);
      expect(Math.sign(o.path[o.path.length - 1].z - line.z)).toBe(side);
    }
  });

  it("the sky: you stand and watch until the last spark", () => {
    const r = live(setOut("fireworks", plan, [], road, { x: road.x, z: road.z - 10 }, 16), 16, 120);
    expect(r.phases).toEqual(["there", "home"]);
    expect(fireworksOn(r.t)).toBe(false);
  });

  it("can be called off half way", () => {
    const o = setOut("cinema", plan, [], road, { x: block.x - 1.5, z: block.z + 2 }, 0);
    const some = live(o, 0, 1).o;
    expect(live(headHome(some, plan, [], home, 1), 1, 60).done).toBe(true);
  });

  it("dresses you as the Mirror did", () => {
    const you = composeYou(DEFAULT_LOOK);
    const out = outingFrames(you);
    for (const [name, rows] of Object.entries(out)) expect(new Set(rows.map((r) => r.length)).size, name).toBe(1);
    expect(out.hero_sit_N[2]).toBe(you.you_N_i[2]);
    expect(out.you_up_S).toHaveLength(you.you_S_i.length - 1);
  });
});
