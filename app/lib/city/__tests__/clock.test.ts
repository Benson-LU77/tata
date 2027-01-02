/** A picture is a moment: nothing moves in it, and nothing is lost to it. */
import { describe, expect, it } from "vitest";
import { blinks, cityClock } from "../clock";

describe("the city's own time", () => {
  it("is the screen's until somebody holds it", () => {
    const c = cityClock();
    expect(c.at(1000)).toBe(1000);
    expect(c.isHeld()).toBe(false);
  });

  it("stands while it is held, and goes on from there", () => {
    const c = cityClock();
    c.hold(1000);
    expect([c.at(1000), c.at(61000)]).toEqual([1000, 1000]);
    c.go(61000);
    expect(c.at(61000)).toBe(1000);
    expect(c.at(61016)).toBe(1016);
  });

  it("never goes back, however many pictures are taken", () => {
    const c = cityClock();
    let last = 0;
    for (let real = 0; real < 20000; real += 16) {
      if (real % 4000 === 0) c.hold(real);
      if (real % 4000 === 2000) c.go(real);
      const now = c.at(real);
      expect(now).toBeGreaterThanOrEqual(last);
      expect(now - last).toBeLessThanOrEqual(16);
      last = now;
    }
  });

  it("is not held twice, nor let go when nobody holds it", () => {
    const c = cityClock();
    c.hold(1000);
    c.hold(5000);
    expect(c.at(9000)).toBe(1000);
    c.go(9000);
    c.go(20000);
    expect(c.at(9000)).toBe(1000);
  });

  it("still knows the hour outside: the bell rings on time", () => {
    const c = cityClock();
    c.hold(1000);
    c.go(601000);
    expect(c.wall(c.at(700000))).toBeCloseTo(performance.timeOrigin + 700000, 3);
  });
});

describe("a blink", () => {
  const all = (held: boolean) => Array.from({ length: 1000 }, (_, i) => blinks(i * 0.05, 3, held));

  it("comes now and then, and is over at once", () => {
    const shut = all(false).filter(Boolean).length;
    expect(shut).toBeGreaterThan(0);
    expect(shut).toBeLessThan(60);
  });

  it("is never what a picture is taken of", () => {
    expect(all(true).some(Boolean)).toBe(false);
  });
});
