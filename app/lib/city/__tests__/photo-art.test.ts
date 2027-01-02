/** What lies over the city while it is photographed, and the print after. */
import { describe, expect, it } from "vitest";
import type { Room, Spot } from "../../notes/camera-art";
import { LEAST } from "../../notes/camera-art";
import { cardSpots, closeAt, cornersAt, cutOut, holderOut, holdersOf, shutterAt, windowAt } from "../photo-art";

const ROOMS: [string, Room, number][] = [
  ["the smallest", { ...LEAST, top: 3, bottom: 2 }, 270 / 460],
  ["an old small phone", { w: 188, h: 334, top: 13, bottom: 2 }, 375 / 667],
  ["a phone", { w: 197, h: 426, top: 33, bottom: 19 }, 393 / 852],
  ["a narrow phone", { w: 188, h: 406, top: 28, bottom: 19 }, 375 / 812],
  ["a narrow phone in a browser", { w: 188, h: 406, top: 3, bottom: 2 }, 375 / 812],
  ["a phone in a browser", { w: 197, h: 426, top: 3, bottom: 2 }, 393 / 852],
  ["a newer phone", { w: 201, h: 437, top: 34, bottom: 19 }, 402 / 874],
  ["a large phone", { w: 220, h: 478, top: 34, bottom: 19 }, 440 / 956],
  ["a tablet", { w: 273, h: 364, top: 5, bottom: 4 }, 820 / 1092],
  ["a window", { w: 640, h: 400, top: 3, bottom: 2 }, 1280 / 800],
];
const apart = (a: Spot, b: Spot) => a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y;
const DAY = 33;

describe.each(ROOMS)("a picture of the city on %s", (_, room, screen) => {
  const kept = cutOut(room, { width: 1200, height: Math.round(1200 / screen) });
  const aspect = kept.w / kept.h;
  const s = cardSpots(room, aspect, DAY);
  const within = (b: Spot) => {
    expect(b.x).toBeGreaterThanOrEqual(0);
    expect(b.y).toBeGreaterThanOrEqual(room.top);
    expect(b.x + b.w).toBeLessThanOrEqual(room.w);
    expect(b.y + b.h).toBeLessThanOrEqual(room.h - room.bottom);
  };

  it("has every key on the screen, and none on another", () => {
    const keys = [closeAt(room), s.card, s.save, s.share, s.again];
    keys.forEach(within);
    within(s.onlyAgain);
    for (const a of keys) for (const b of keys) if (a !== b) expect(apart(a, b)).toBe(true);
    expect(apart(shutterAt(room), closeAt(room))).toBe(true);
    // clear of the bar itself: seven dots, at the very bottom
    expect(shutterAt(room).y + 42).toBeLessThanOrEqual(room.h - 8);
  });

  it("holds the print by its corners: clear of the picture, the day and every key", () => {
    const held = holdersOf(s.card);
    for (const at of held) {
      for (const key of [closeAt(room), s.save, s.share, s.again, s.date, s.heart]) expect(apart(at, key)).toBe(true);
      expect(at.x).toBeGreaterThanOrEqual(0);
      expect(at.x + at.w).toBeLessThanOrEqual(room.w);
    }
    // a triangle: it is the slope that must not reach the picture
    expect(s.photo.x - held[0].x + (s.photo.y - held[0].y)).toBeGreaterThanOrEqual(held[0].w);
  });

  it("leaves room for the cat on top, and its heart", () => expect(s.card.y - 39).toBeGreaterThanOrEqual(room.top));

  it("shows the picture in its own shape", () => {
    expect(Math.abs(s.photo.w - s.photo.h * aspect)).toBeLessThanOrEqual(1);
  });

  it("writes the day in the middle under it, heart and all", () => {
    const left = s.date.x - s.photo.x;
    const right = s.photo.x + s.photo.w - (s.heart.x + s.heart.w);
    expect(Math.abs(left - right)).toBeLessThanOrEqual(1);
  });

  it("keeps what is between the corners, and nothing that was cut is inside them", () => {
    const k = cornersAt(room);
    const w = windowAt(room);
    expect(k.y).toBeGreaterThanOrEqual(w.y);
    expect(k.y + k.h).toBeLessThanOrEqual(w.y + w.h);
    expect(Math.abs(kept.y / (1200 / screen) - w.y / room.h)).toBeLessThan(0.002);
    expect(Math.abs(kept.h / (1200 / screen) - w.h / room.h)).toBeLessThan(0.004);
  });

  it("tucks the way out into its corner, evenly", () => {
    const k = cornersAt(room);
    const x = closeAt(room);
    expect(x.y - k.y).toBe(k.x + k.w - (x.x + x.w));
  });
});

it("a phone's picture is 9:16, clear of the shutter; a wide screen's is all of it", () => {
  for (const [name, room, screen] of ROOMS) {
    const cut = cutOut(room, { width: 1206, height: Math.round(1206 / screen) });
    if (name.includes("phone") && !name.includes("old")) {
      expect(cut.w / cut.h).toBeCloseTo(9 / 16, 3);
      const w = windowAt(room);
      expect(w.y + w.h - shutterAt(room).y).toBeLessThanOrEqual(2);
    }
    if (name === "a tablet" || name === "a window") expect(cut).toEqual({ x: 0, y: 0, w: 1206, h: Math.round(1206 / screen) });
  }
});

it("the corners go on one after the other, and stay", () => {
  expect([0, 1, 2, 3].map((n) => holderOut(n, 0))).toEqual([5, null, null, null]);
  expect([0, 1, 2, 3].map((n) => holderOut(n, 100))).toEqual([1, 5, null, null]);
  expect([0, 1, 2, 3].map((n) => holderOut(n, 600))).toEqual([0, 0, 0, 0]);
});
