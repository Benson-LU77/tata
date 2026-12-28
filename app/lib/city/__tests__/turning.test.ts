/** the merry-go-round and the rocket: whole at every angle and every moment */

import { describe, expect, it } from "vitest";
import { buildAtlas } from "../sprites/atlas";
import { DEFAULT_LOOK, composeYou } from "../sprites/compose";
import { SPRITES, TEXEL } from "../sprites/data";
import { OUTFIT_IDS } from "../sprites/outfits";
import {
  CAROUSEL_STEPS, FLIGHT, STEAM_FRAMES, TURNING_PX,
  RIDE_SECONDS, carouselSeen, flightFrom, gantrySeen, horseBack, nearestHorse, riderPoses, riderSeen, rocketAt, rocketSeen, roofSeen, saddle,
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
    const from = (yaw: number) => { const s = horseBack(yaw, 5, 2); return Math.hypot(s.x, s.z); };
    expect(from(0)).toBeGreaterThan(14 * TEXEL);
    for (const yaw of YAWS) expect(from(yaw)).toBeCloseTo(from(0), 5);
  });

  it("all of you is up there, whatever you have on: head, body and legs", () => {
    for (const outfit of OUTFIT_IDS) {
      const you = composeYou({ ...DEFAULT_LOOK, outfit });
      const poses = riderPoses(you);
      expect(Object.keys(poses).sort()).toEqual(["hero_horse_E", "hero_horse_N", "hero_horse_S"]);
      for (const [name, rows] of Object.entries(poses)) {
        expect(new Set(rows.map((r) => r.length)).size, name).toBe(1);
        expect(rows.length, name).toBeGreaterThan(20);
        // your own hat and face, and your own feet
        const own = you[`you_${name.slice(-1)}_i`].slice(0, 13);
        expect(rows.slice(0, 13).map((r) => r.slice(0, own[0].length)), name).toEqual(own);
        expect(rows.slice(19).join(""), name).toMatch(/[1-9a-j]/);
      }
    }
  });

  it("you can be seen from hat to shoes for half of every turn", () => {
    const poses = riderPoses(composeYou(DEFAULT_LOOK));
    const tilt = Math.sin(0.62);
    const horse = nearestHorse(0);
    let whole = 0;
    for (const t of times(RIDE_SECONDS * 10, 0.1)) {
      const s = saddle(t, horse);
      const you = riderSeen(t, horse);
      const rows = poses[you.name];
      const [base, roof] = [carouselSeen(t), roofSeen(t)];
      // is there ink of `seen` here: across from the middle, down from the ground
      const over = (seen: typeof base, x: number, y: number) => {
        const r = SPRITES[seen.name];
        const row = r[y - (seen.foot - (seen.lift ?? 0) - r.length)];
        return row !== undefined && (row[Math.floor(x + row.length / 2)] ?? ".") !== ".";
      };
      let all = 0;
      let shown = 0;
      rows.forEach((row, j) => [...row].forEach((ch, i) => {
        if (ch === ".") return;
        all += 1;
        const x = s.across + (you.mirror ? row.length - 1 - i : i) - row.length / 2;
        const y = Math.round(s.near * tilt - s.up) - rows.length + j;
        if (!over(roof, x, y) && !(you.behind && over(base, x, y))) shown += 1;
      }));
      if (shown / all > 0.95) whole += 0.1;
    }
    expect(whole).toBeGreaterThan(RIDE_SECONDS * 0.45);
  });

  it("goes behind the middle, not across the front of it", () => {
    for (const t of times(180, 0.1)) {
      const { across, near } = saddle(t, 0);
      if (near < 0 && Math.abs(across) < 9) expect(riderSeen(t, 0).behind).toBe(true);
      if (near > 0) expect(riderSeen(t, 0).behind).toBe(false);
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
