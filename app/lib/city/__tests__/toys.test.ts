/** the swings, the slide and the piano: you on them, in one piece */

import { describe, expect, it } from "vitest";
import { composeYou, DEFAULT_LOOK } from "../sprites/compose";
import { SPRITES } from "../sprites/data";
import { SLIDE_SECONDS, keyAt, notesAt, slideAt, swingAt, swingName, swingSeat, toyPoses, tuneBeat } from "../sprites/toys";

const STEP = 1 / 60;

describe("things to play with", () => {
  it("the swing starts still, goes both ways, and is still again at the end", () => {
    const all = new Set<number>();
    let was = swingAt(0, 30);
    expect(was.dx).toBe(0);
    for (let t = 0; t <= 30; t += STEP) {
      const s = swingAt(t, 30 - t);
      expect(SPRITES[swingName(s.dx)], swingName(s.dx)).toBeDefined();
      expect(Math.abs(s.dx - was.dx)).toBeLessThanOrEqual(1);
      expect(Math.abs(swingSeat(s).up - swingSeat(was).up)).toBeLessThanOrEqual(2);
      all.add(s.dx);
      was = s;
    }
    expect(all.size).toBe(15);
    expect(swingAt(30, 0).dx).toBe(0);
  });

  it("the slide: up the ladder, down, and round again, with no jumps", () => {
    let was = slideAt(0);
    const poses = [was.pose];
    for (let t = 0; t < SLIDE_SECONDS; t += STEP) {
      const s = slideAt(t);
      expect(Math.hypot(s.across - was.across, s.up - was.up), `${t}`).toBeLessThan(6);
      if (s.pose !== was.pose) poses.push(s.pose);
      was = s;
    }
    expect(poses).toEqual(["climb", "peek", "down", "land", "back", "climb", "peek", "down", "land"]);
    expect(was.last).toBe(true);
  });

  it("the piano plays a tune, with rests, on the same five notes", () => {
    const keys = Array.from({ length: 64 }, (_, i) => keyAt(i));
    expect(keyAt(-1)).toBeNull();
    expect(keys.slice(0, 32)).toEqual(keys.slice(32));
    expect(keys).toContain(null);
    for (const k of keys) if (k !== null) expect([0, 2, 4, 7, 9]).toContain(k % 12);
    expect(tuneBeat(0)).toBe(0);
    expect(notesAt(0)).toHaveLength(1);
    for (const n of notesAt(9.5)) expect(SPRITES[n.name]).toBeDefined();
  });

  it("whatever the Mirror put on you comes along", () => {
    const you = composeYou(DEFAULT_LOOK);
    const poses = toyPoses(you);
    for (const [name, rows] of Object.entries(poses)) expect(new Set(rows.map((r) => r.length)).size, name).toBe(1);
    expect(poses.hero_swing_1[2]).toContain(you.you_E_i[2]);
    expect(poses.hero_piano_0[2]).toBe(you.you_N_i[2]);
  });
});
