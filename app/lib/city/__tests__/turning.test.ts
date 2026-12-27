/** the merry-go-round and the rocket: whole at every angle and every moment */

import { describe, expect, it } from "vitest";
import { buildAtlas } from "../sprites/atlas";
import { SPRITES, TEXEL } from "../sprites/data";
import {
  CAROUSEL_STEPS, FLIGHT, STEAM_FRAMES, TURNING_PX,
  carouselSeen, flightFrom, gantrySeen, horseBack, nearestHorse, rocketAt, rocketSeen, roofSeen, saddle,
} from "../sprites/turning";

const YAWS = Array.from({ length: 16 }, (_, i) => (i * Math.PI) / 4 - 2 * Math.PI);
const times = (n: number, step: number) => Array.from({ length: n }, (_, i) => i * step);

describe("things that turn", () => {
  it("every drawing is square, inked, and fits the atlas", () => {
    for (const [name, rows] of Object.entries(TURNING_PX)) {
      expect(new Set(rows.map((r) => r.length)).size, name).toBe(1);
      expect(rows.join(""), name).toMatch(/^[.0-9]+$/);
    }
    const { frames } = buildAtlas();
    for (const name of Object.keys(TURNING_PX)) expect(frames[name], name).toBeDefined();
  });

  it("the merry-go-round goes through all its drawings, roof and deck together", () => {
    const seen = new Set<string>();
    for (const t of times(400, 0.05)) {
      const base = carouselSeen(t);
      const roof = roofSeen(t);
      expect(SPRITES[base.name]).toBeDefined();
      expect(SPRITES[roof.name]).toBeDefined();
      expect(roof.name.split("_").pop()).toBe(base.name.split("_").pop());
      expect(roof.lift).toBeGreaterThan(0);
      seen.add(base.name);
    }
    expect(seen.size).toBe(CAROUSEL_STEPS);
  });

  it("a rider starts at the front and is carried round without a jump", () => {
    for (const t0 of [0, 3.3, 17.9, 100.2]) {
      const horse = nearestHorse(t0);
      expect(saddle(t0, horse).near).toBeGreaterThan(14);
      for (const t of times(700, 0.05)) {
        const a = saddle(t0 + t, horse);
        const b = saddle(t0 + t + 0.05, horse);
        expect(Math.hypot(a.across - b.across, a.near - b.near)).toBeLessThan(2.5);
        expect(Math.abs(a.up - b.up)).toBeLessThanOrEqual(2);
      }
    }
  });

  it("a seat turned with the camera stays as far from the middle", () => {
    for (const yaw of YAWS) {
      const s = horseBack(yaw, 5, 2);
      expect(Math.hypot(s.x, s.z)).toBeCloseTo(17.5 * TEXEL, 5);
    }
  });

  it("the rocket and its tower have a drawing from everywhere, flying or not", () => {
    for (const yaw of YAWS)
      for (const t of times(120, 1)) {
        expect(SPRITES[rocketSeen(yaw, t, null).name]).toBeDefined();
        expect(SPRITES[gantrySeen(yaw, t, 20).name]).toBeDefined();
      }
  });

  it("goes up, is away, comes back to the very spot, and never jumps while in sight", () => {
    expect(rocketAt(10, null)).toEqual({ up: 0, fire: false, steam: -1, gone: false });
    let last = rocketAt(10, 10);
    let away = false;
    for (const t of times(FLIGHT * 30, 1 / 30)) {
      const now = rocketAt(10 + t, 10);
      if (!now.gone && !last.gone) expect(Math.abs(now.up - last.up)).toBeLessThan(1);
      if (now.steam >= 0) expect(STEAM_FRAMES[now.steam]).toBeDefined();
      away ||= now.gone;
      last = now;
    }
    expect(away).toBe(true);
    expect(rocketAt(10 + FLIGHT + 0.1, 10).up).toBe(0);
  });

  it("the timetable gives way to a passenger", () => {
    expect(flightFrom(76, null)).toBe(75);
    // asked for just before: that flight goes, and the other one is dropped
    expect(flightFrom(76, 70)).toBe(70);
    expect(flightFrom(70 + FLIGHT + 1, 70)).toBeNull();
    expect(flightFrom(376, 70)).toBe(375);
  });
});
