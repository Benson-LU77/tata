import { describe, expect, it } from "vitest";
import { around, BACK, landsDown, lensAt, mapHeading, roomBehind, skyRound, streetHeading, tipped, twoFingers, inSight } from "../street";

const PHONE = 393 / 852;
const box = (x: number, z: number, half = 1.2, tall = 6) => ({ x, z, half, tall });
const tallAt = (l: ReturnType<typeof lensAt>) => 2 * l.dist * Math.tan(l.fov / 2);

describe("the lens on its way down", () => {
  it("starts out as the map: same size, same tilt, same place on the screen", () => {
    for (const view of [7.1, 28.6, 180]) {
      const l = lensAt(0, view, PHONE);
      expect(tallAt(l)).toBeCloseTo(view, 6);
      expect(l.tilt).toBeCloseTo(0.62, 6);
      expect(l.aim).toBe(0);
      expect(l.drop).toBeCloseTo(0.28, 6);
    }
  });
  it("ends up behind you, level, at the height of a hat", () => {
    const l = lensAt(1, 28.6, PHONE);
    expect(l.dist).toBeCloseTo(BACK, 6);
    expect(l.tilt).toBeLessThan(0.05);
    const high = l.aim + Math.sin(l.tilt) * l.dist;
    expect(high).toBeGreaterThan(2);
    expect(high).toBeLessThan(3.2);
    expect(l.drop).toBe(0);
  });
  it("goes all the way without a jump", () => {
    for (let i = 0; i < 100; i += 1) {
      const a = lensAt(i / 100, 28.6, PHONE);
      const b = lensAt((i + 1) / 100, 28.6, PHONE);
      expect(Math.abs(Math.log(b.dist / a.dist))).toBeLessThan(0.06);
      expect(b.tilt).toBeLessThanOrEqual(a.tilt + 1e-9);
      expect(b.tilt).toBeGreaterThan(a.tilt - 0.02);
    }
  });
  it("never goes under the pavement, however low you look", () => {
    for (const back of [2.6, 4.5, 9, 15]) {
      const l = lensAt(1, 28.6, PHONE, back, -0.9);
      expect(l.aim + Math.sin(l.tilt) * l.dist).toBeGreaterThan(0.5);
    }
  });
  it("does not bend a wide screen", () => {
    const l = lensAt(1, 28.6, 16 / 9);
    expect((Math.atan(Math.tan(l.fov / 2) * (16 / 9)) * 360) / Math.PI).toBeLessThan(79);
  });
});

describe("room behind you", () => {
  it("is all of it on an open street", () => expect(roomBehind({ x: 0, z: 0 }, 0, [box(6, 4)], 9)).toBe(9));
  it("stops short of a wall", () => {
    const r = roomBehind({ x: 0, z: 0 }, 0, [box(0, 6)], 9);
    expect(r).toBeLessThan(6 - 1.2);
    expect(r).toBeGreaterThan(3);
  });
  it("looks over a low roof", () => expect(roomBehind({ x: 0, z: 0 }, 0, [box(0, 6, 1.2, 1)], 9)).toBe(9));
  it("ignores what is in front of you", () => expect(roomBehind({ x: 0, z: 0 }, 0, [box(0, -4)], 9)).toBe(9));
  it("keeps you in the picture with your back to a wall", () => expect(roomBehind({ x: 0, z: 0 }, 0, [box(0, 1.6)], 9)).toBeGreaterThan(2));
});

describe("which way to look", () => {
  const row = [...Array(8)].flatMap((_, i) => [box(-3, i * 3 - 12), box(3, i * 3 - 12)]);
  it("looks along the street, not at the houses on it", () => {
    for (const yaw of [0.3, Math.PI / 4, 1.2, 2.5, -2, 7]) {
      const to = streetHeading({ x: 0, z: 0 }, yaw, row);
      expect(Math.abs(Math.sin(to))).toBeLessThan(1e-6);
      expect(Math.abs(to - yaw)).toBeLessThanOrEqual(Math.PI / 2 + 1e-6);
    }
  });
  it("sits the map back the way it was, by the nearest quarter", () => {
    const was = Math.PI / 4;
    expect(mapHeading(0.1, was)).toBeCloseTo(was, 6);
    expect(Math.abs(mapHeading(4, was) - 4)).toBeLessThanOrEqual(Math.PI / 4 + 1e-6);
    expect(Math.abs(Math.sin(2 * mapHeading(4, was)))).toBeCloseTo(1, 6);
  });
  it("takes the short way round", () => expect(around(6)).toBeCloseTo(6 - 2 * Math.PI, 6));
});

describe("two fingers", () => {
  const at = (ax: number, ay: number, bx: number, by: number): [{ x: number; y: number }, { x: number; y: number }] => [{ x: ax, y: ay }, { x: bx, y: by }];
  const rest = at(100, 400, 250, 410);
  const moved = (ax: number, ay: number, bx: number, by: number) => at(100 + ax, 400 + ay, 250 + bx, 410 + by);
  it("waits until they have said something", () => {
    expect(twoFingers(rest, moved(1, -3, 0, -2), false)).toBeNull();
    expect(twoFingers(rest, moved(0, -12, 0, 0), false)).toBeNull(); // one is ahead of the other
  });
  it("does not take the quicker finger for the only one", () => {
    expect(twoFingers(rest, moved(0, -60, 0, 0), false, 1)).toBeNull();
    expect(twoFingers(rest, moved(0, -60, 1, -55), false, 1)).toBe("tilt");
  });
  it("both up the screen tips the map over", () => expect(twoFingers(rest, moved(2, -14, -1, -11), false)).toBe("tilt"));
  it("both down brings it back, and on the map only moves it", () => {
    expect(twoFingers(rest, moved(2, 14, -1, 11), true)).toBe("tilt");
    expect(twoFingers(rest, moved(2, 14, -1, 11), false)).toBe("map");
  });
  it("a pinch, a twist and a slide stay what they were", () => {
    expect(twoFingers(rest, moved(-12, -3, 12, 2), false)).toBe("map");
    expect(twoFingers(rest, moved(0, -12, 0, 12), false)).toBe("map");
    expect(twoFingers(rest, moved(14, -5, 13, -6), false)).toBe("map");
    expect(twoFingers(rest, moved(0, -24, 0, 0), false)).toBe("map");
  });
  it("follows the fingers, and settles at the end they meant", () => {
    expect(tipped(0, -100, 852)).toBeGreaterThan(0.25);
    expect(tipped(0, -2000, 852)).toBe(1);
    expect(tipped(1, 2000, 852)).toBe(0);
    expect(landsDown(0.4, 0, 0)).toBe(true);
    expect(landsDown(0.1, 0, 0)).toBe(false);
    expect(landsDown(0.1, 0, 2)).toBe(true);
    expect(landsDown(0.6, 1, 0)).toBe(false);
    expect(landsDown(0.9, 1, 0)).toBe(true);
  });
});

it("walks no further than you can see", () => {
  expect(inSight({ x: 0, z: 0 }, { x: 0, z: 5 })).toEqual({ x: 0, z: 5 });
  expect(inSight({ x: 0, z: 0 }, { x: 0, z: 400 }).z).toBeCloseTo(30, 6);
});

it("the sky meets itself behind you", () => {
  expect(skyRound(PHONE, (55 * Math.PI) / 180)).toBe(13);
  expect(Number.isInteger(skyRound(1.6, 0.9))).toBe(true);
});
