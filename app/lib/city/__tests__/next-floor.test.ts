import { describe, expect, it } from "vitest";
import { floorsOf, nextFloor } from "../plan";

describe("the next floor", () => {
  it("is as far away as it says, and the row of windows only fills", () => {
    let last = { floors: 0, part: 0 };
    for (let w = 1; w <= 3000; w += 1) {
      const { need, part } = nextFloor(w);
      const floors = floorsOf(w);
      expect(part).toBeGreaterThan(0);
      expect(part).toBeLessThanOrEqual(1);
      if (need) {
        expect(floorsOf(w + need)).toBeGreaterThan(floors);
        expect(floorsOf(w + need - 1)).toBe(floors);
      }
      if (floors === last.floors) expect(part).toBeGreaterThanOrEqual(last.part);
      last = { floors, part };
    }
    expect(nextFloor(0)).toEqual({ need: 0, part: 0 });
  });
});
