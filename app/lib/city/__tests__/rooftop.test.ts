import { expect, it } from "vitest";
import { massing } from "../voxel";

/** from down in the street you can see under a water tank that stands on nothing */
it("nothing on a roof hangs in the air", () => {
  const loose: string[] = [];
  for (let seed = 1; seed < 1500; seed += 1) {
    for (const floors of [1, 3, 5, 9, 16, 24]) {
      for (const shared of [false, true]) {
        const boxes = massing({ file: "a", date: "2026-01-01", x: 0, z: 0, half: 1.2, floors, seed: seed * 7919, lit: 0.5, shared });
        for (const b of boxes) {
          if (b.y < 0.01) continue;
          const held = boxes.some((o) => o !== b && o.y < b.y && o.y + o.h >= b.y - 0.02 && Math.abs(o.x - b.x) < (o.w + b.w) / 2 && Math.abs(o.z - b.z) < (o.d + b.d) / 2);
          if (!held) loose.push(`${seed}/${floors}${shared ? "s" : ""} ${b.part ?? "box"} at ${b.y.toFixed(2)}`);
        }
      }
    }
  }
  expect([loose.length, ...loose.slice(0, 5)]).toEqual([0]);
});
