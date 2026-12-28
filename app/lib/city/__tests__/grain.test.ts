import { describe, expect, it } from "vitest";
import { grainFor, shownUp, spriteScale } from "../grain";
import { TEXEL } from "../sprites/data";

/** how much bigger than life a drawn thing stands beside the buildings */
const oversize = (dh: number, dpr: number, view: number) => {
  const grain = grainFor(dh, dpr, view);
  const kf = (dh / grain / view) * TEXEL;
  return spriteScale(kf) / kf;
};
const PHONES = [[2556, 3], [2532, 3], [2796, 3], [2868, 3], [2001, 3], [1334, 2]] as const;

describe("the grain of the picture", () => {
  it("is what it always was at the usual distance and closer", () => {
    for (const [dh, dpr] of [...PHONES, [1800, 2], [900, 1], [1040, 1]] as const) {
      const usual = Math.max(2, Math.floor(dh / 432 + 0.15));
      for (const view of [28.6, 21.4, 14.3, 10.7, 7.1]) expect(grainFor(dh, dpr, view), `${dh} at ${view}`).toBe(usual);
    }
  });

  it("gets finer as the city shrinks, so people shrink with the towers", () => {
    for (const [dh, dpr] of PHONES) {
      for (const view of [42.9, 64, 90]) {
        const r = oversize(dh, dpr, view);
        expect(r, `${dh} at ${view}`).toBeGreaterThan(0.75);
        // a small 2x screen has no finer pixel to give that wouldn't leave
        // people at two thirds of their size instead
        expect(r, `${dh} at ${view}`).toBeLessThan(dpr > 2 ? 1.35 : 1.5);
      }
    }
    // the phone in hand
    expect(oversize(2556, 3, 42.9)).toBeCloseTo(1, 1);
    expect(oversize(2556, 3, 64)).toBeLessThan(1.15);
  });

  it("only ever goes one way as you zoom out, and stops short of dust", () => {
    for (const [dh, dpr] of [...PHONES, [1800, 2], [900, 1]] as const) {
      let last = Infinity;
      for (let view = 7; view < 400; view += 0.5) {
        const g = grainFor(dh, dpr, view);
        expect(g).toBeLessThanOrEqual(last);
        expect(g).toBeGreaterThanOrEqual(dpr > 1 ? 2 : 1);
        last = g;
      }
    }
  });

  it("keeps whoever is on a drawing where the drawing has a place for them", () => {
    for (const [dh, dpr] of [...PHONES, [1640, 2], [1800, 2], [900, 1]] as const)
      for (const view of [28.6, 21.4, 14.3, 10.7])
        for (const resting of [true, false]) {
          const kf = (dh / grainFor(dh, dpr, view) / view) * TEXEL;
          const k = spriteScale(kf, resting);
          const [foot, up] = [15, 13];
          // the drawing stands on its last row, `foot` below the ground line,
          // and from there up it is as big as it is drawn, not as the city is
          expect(shownUp(up, foot, k / kf) * kf, `${dh} at ${view}`).toBeCloseTo(-foot * kf + (foot + up) * k, 6);
        }
    // a zoom under way is not held to whole steps
    expect(spriteScale(1.4, false)).toBe(1.4);
    expect(spriteScale(1.4)).toBe(1);
  });
});
