/** on and off things: one hop each way, and nobody in two places */

import { describe, expect, it } from "vitest";
import { HOP, grounded, hopAt, hopStep, type Hop, type Place3 } from "../hop";

const cam: Place3 = { x: 0.5, y: 0.6, z: 0.5 };
const ground: Place3 = { x: 10, y: 0, z: 5 };
const seat: Place3 = { x: 11, y: 2, z: 5 };
const off = (a: Place3, b: Place3) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

describe("a hop", () => {
  it("starts where you stood, ends in the seat, and never jumps", () => {
    let h: Hop = hopStep({ ...grounded, last: ground }, false, 0);
    h = hopStep(h, true, 1);
    let at = ground;
    for (let t = 1; t < 1 + HOP; t += 1 / 60) {
      const now = hopAt(h, seat, t, cam);
      expect(now).not.toBeNull();
      expect(off(now!, at)).toBeLessThan(0.45);
      at = now!;
    }
    expect(hopAt(h, seat, 1 + HOP, cam)).toBeNull();
    expect(off(at, seat)).toBeLessThan(0.45);
  });

  it("happens once a seat, not once a frame", () => {
    const h = hopStep({ ...grounded, last: ground }, true, 1);
    expect(hopStep(h, true, 1.2)).toBe(h);
    expect(hopStep(h, false, 3).since).toBe(3);
  });

  it("is no way across town, and there is none before you were drawn", () => {
    expect(hopAt(hopStep({ ...grounded }, true, 1), seat, 1.1, cam)).toBeNull();
    const h = hopStep({ ...grounded, last: { x: 90, y: 0, z: 5 } }, true, 1);
    expect(hopAt(h, seat, 1.1, cam)).toBeNull();
  });
});
