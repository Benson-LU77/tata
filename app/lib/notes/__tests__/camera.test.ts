/** What the frame shows is what is kept: the promise of the camera, in numbers. */
import { describe, expect, it } from "vitest";
import { albumSpots, aimSpots, CLOSE, keptSpots, layOut, LEAST, shotSpots, type Room, type Scene, type Spot } from "../camera-art";
import { chosen, DOTS_H, DOTS_W } from "../photo";

const SHAPE = DOTS_W / DOTS_H;
const inside = (c: { x: number; y: number; w: number; h: number }, w: number, h: number) => {
  expect(c.x).toBeGreaterThanOrEqual(-1e-6);
  expect(c.y).toBeGreaterThanOrEqual(-1e-6);
  expect(c.x + c.w).toBeLessThanOrEqual(w + 1e-6);
  expect(c.y + c.h).toBeLessThanOrEqual(h + 1e-6);
  expect(c.w / c.h).toBeCloseTo(SHAPE, 6);
};

describe("the camera's frame", () => {
  it("asks for no finger where there is next to nothing to choose", () => {
    for (const [w, h] of [[1920, 1080], [1560, 840], [1000, 540]]) {
      const p = chosen(w, h, 208, 0);
      expect(p.axis).toBe(null);
      inside(p.crop, w, h);
      // the little that is lost is lost evenly
      expect(Math.abs(p.crop.y - (h - p.crop.y - p.crop.h))).toBeLessThan((2 * h) / DOTS_H);
      expect(p).toEqual(chosen(w, h, 208, 1));
    }
  });

  it("keeps the same part whichever window it is looked at through", () => {
    // a small phone aims through a lower window than it shows the photo in
    for (const at of [0, 0.3, 0.42, 1])
      expect(chosen(1440, 1920, 208, at).crop).toEqual(chosen(1440, 1920, 100, at).crop);
  });

  it("goes over a picture from one end to the other", () => {
    for (const [w, h, axis] of [[3024, 4032, "y"], [1179, 2556, "y"], [4032, 3024, "y"], [6000, 1500, "x"], [1560, 840, null]] as const)
      for (const tall of [208, 100]) {
        for (const at of [0, 0.42, 1]) {
          const p = chosen(w, h, tall, at);
          expect(p.axis).toBe(axis);
          inside(p.crop, w, h);
          expect(p.band).toBeGreaterThanOrEqual(0);
          expect(p.band + DOTS_H).toBeLessThanOrEqual(tall);
          const k = Math.max(DOTS_W / w, DOTS_H / h);
          expect(p.y + p.crop.y * k).toBeCloseTo(p.band, 6);
          expect(p.x + p.crop.x * k).toBeCloseTo(0, 6);
        }
        // less than one dot is left out at the far end
        const k = Math.max(DOTS_W / w, DOTS_H / h);
        const end = chosen(w, h, tall, 1).crop;
        if (axis === "y") expect((h - end.y - end.h) * k).toBeLessThan(1);
        if (axis === "x") expect((w - end.x - end.w) * k).toBeLessThan(1);
      }
  });
});

describe("the camera on a screen", () => {
  it("keeps every button on it, down to the smallest", () => {
    const rooms: Room[] = [
      { w: LEAST.w, h: LEAST.h, top: 0, bottom: 0 },
      { w: 188, h: 334, top: 13, bottom: 2 },
      { w: 197, h: 426, top: 33, bottom: 19 },
      { w: 640, h: 400, top: 3, bottom: 2 },
    ];
    for (const room of rooms) {
      const heights = (["aim", "shot", "choose"] as Scene[]).map((s) => layOut(s, room).oy);
      expect(new Set(heights).size).toBe(1); // the way out stays under the finger
      for (const scene of ["aim", "shot", "choose"] as Scene[]) {
        const l = layOut(scene, room);
        const all: Spot[] = Object.values({ CLOSE, ...(scene === "aim" ? aimSpots(l) : scene === "shot" ? shotSpots(l) : albumSpots(l)) })
          .filter((s): s is Spot => typeof s === "object");
        for (const s of all) {
          expect(l.ox + s.x).toBeGreaterThanOrEqual(0);
          expect(l.ox + s.x + s.w).toBeLessThanOrEqual(room.w);
          expect(l.oy + s.y).toBeGreaterThanOrEqual(room.top);
          expect(l.oy + s.y + s.h).toBeLessThanOrEqual(room.h - room.bottom);
        }
        expect(l.tall).toBeGreaterThanOrEqual(DOTS_H);
      }
    }
  });
});

describe("the page a photo is kept on", () => {
  const rooms: Room[] = [
    { w: LEAST.w, h: LEAST.h, top: 0, bottom: 0 },
    { w: 188, h: 334, top: 13, bottom: 2 },
    { w: 197, h: 426, top: 33, bottom: 19 },
  ];
  it("shows the diary's own dots one for one, clear of the words and the keys", () => {
    for (const room of rooms)
      for (const whole of [false, true]) {
        const l = layOut("choose", room);
        const s = keptSpots(l, 46, whole);
        expect([s.photo.w, s.photo.h]).toEqual([DOTS_W, DOTS_H]);
        expect(s.card.x).toBeGreaterThanOrEqual(15);
        expect(s.card.x + s.card.w).toBeLessThanOrEqual(182);
        expect(s.card.y).toBeGreaterThanOrEqual(48 + 26); // the cat's headroom
        expect(s.date.y + s.date.h).toBeLessThanOrEqual(s.card.y + s.card.h);
        if (!whole) expect(s.card.y + s.card.h).toBeLessThanOrEqual(s.say.y);
        expect(s.say.y + s.say.h).toBeLessThanOrEqual(s.yes.y);
        // the one key of a past day stands in the same row, in the middle
        expect([s.off.y, s.off.h]).toEqual([s.yes.y, s.yes.h]);
        expect(s.off.x * 2 + s.off.w).toBe(197);
      }
  });
});
