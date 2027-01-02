/** Going nearer, in numbers: what the frame shows is still what is kept. */
import { describe, expect, it } from "vitest";
import { chosen, depths, DOTS_H, DOTS_W, lightAt, PLAIN, sampled } from "../photo";
import { MOST, moved, nextStop, shown, spread, START, zoomed, type Sight, type View } from "../zoom";

const SHAPES = [[1440, 1920], [1080, 1920], [1920, 1440], [1920, 1080], [1179, 2556], [6000, 1500], [1560, 840]] as const;
const ZOOMS = Array.from({ length: 31 }, (_, i) => 1 + i / 10);
const see = ({ w, h, tall }: Sight, v: View) => chosen(w, h, tall, v.at, v.near);
const middle = (s: Sight, v: View) => {
  const { crop } = see(s, v);
  return [crop.x + crop.w / 2, crop.y + crop.h / 2];
};

describe("going nearer", () => {
  it("goes smoothly from one to four, and says it in tenths", () => {
    expect(spread(1, 1.3)).toBe(1.3);
    expect(spread(2, 1.313)).toBeCloseTo(2.626, 9);
    expect(shown(spread(2, 1.313))).toBe(2.6);
    expect(spread(1, 1.01)).toBe(1);
    expect(spread(2.6, 9)).toBe(MOST);
    expect(spread(2.6, 0.01)).toBe(1);
    expect(spread(2, NaN)).toBe(2);
    expect(spread(2, Infinity)).toBe(2);
  });
  it("has a key that goes on to the next stop and then back", () => {
    expect([1, 1.5, 2, 2.6, 3.9, 4].map(nextStop)).toEqual([2, 2, 4, 4, 4, 1]);
    // what reads 2x goes on from two: the key never seems to do nothing
    expect([1.97, 2.04, 3.97].map(nextStop)).toEqual([4, 4, 1]);
  });

  it("keeps exactly what the frame shows, anywhere in the picture", () => {
    for (const [w, h] of SHAPES)
      for (const tall of [208, 100])
        for (const zoom of ZOOMS)
          for (const at of [0, 0.42, 1])
            for (const across of [0, 0.5, 1])
              for (const hold of [null, 0, 0.42, 1]) {
                const p = chosen(w, h, tall, at, { zoom, across, hold });
                const { crop, k } = p;
                expect(crop.x).toBeGreaterThanOrEqual(-1e-6);
                expect(crop.y).toBeGreaterThanOrEqual(-1e-6);
                expect(crop.x + crop.w).toBeLessThanOrEqual(w + 1e-6);
                expect(crop.y + crop.h).toBeLessThanOrEqual(h + 1e-6);
                expect(crop.w * zoom).toBeCloseTo(DOTS_W / Math.max(DOTS_W / w, DOTS_H / h), 6);
                expect(p.band).toBeGreaterThanOrEqual(0);
                expect(p.band + DOTS_H).toBeLessThanOrEqual(tall);
                // the dot in the frame's corner is the one the crop begins with
                expect(p.y + crop.y * k).toBeCloseTo(p.band, 6);
                expect(p.x + crop.x * k).toBeCloseTo(0, 6);
                // and the window never looks past a picture that could fill it
                if (h * k >= tall + 1) {
                  expect(p.y).toBeLessThanOrEqual(0);
                  expect(p.y + h * k).toBeGreaterThanOrEqual(tall - 1);
                }
              }
  });

  it("changes nothing for whoever does not use it", () => {
    for (const [w, h] of SHAPES) for (const at of [0, 0.42, 1]) expect(chosen(w, h, 208, at, PLAIN)).toEqual(chosen(w, h, 208, at));
  });

  it("stays on what the frame was on, there and back", () => {
    for (const [w, h] of SHAPES) {
      const s = { w, h, tall: 208 };
      const [x, y] = middle(s, START);
      let v: View = START;
      for (const zoom of [...ZOOMS, ...[...ZOOMS].reverse()]) {
        const before = see(s, v);
        v = zoomed(s, v, zoom);
        const now = see(s, v);
        const [mx, my] = middle(s, v);
        // rounding to whole dots may add up over sixty steps, to no more than this
        expect(Math.abs(mx - x) * now.k).toBeLessThan(6);
        expect(Math.abs(my - y) * now.k).toBeLessThan(6);
        // the frame itself does not jump about meanwhile
        expect(Math.abs(now.band - before.band)).toBeLessThan(12);
      }
      expect(v.near.zoom).toBe(1);
    }
  });

  it("moves with the finger whatever is seen to move", () => {
    for (const [w, h] of SHAPES)
      for (const zoom of [1.1, 1.3, 2, 2.6, 4]) {
        const s = { w, h, tall: 208 };
        const from = zoomed(s, START, zoom);
        const a = see(s, from);
        const b = see(s, moved(s, from, 5, 5));
        if (a.spareX >= 20) expect(Math.abs(b.x - a.x - 5)).toBeLessThanOrEqual(1);
        if (a.slides) expect(Math.abs(b.y - a.y - 5)).toBeLessThanOrEqual(1);
        else if (a.travelY >= 20) expect(Math.abs(b.band - a.band - 5)).toBeLessThanOrEqual(1);
      }
  });

  it("drags as it always did while it is not magnified", () => {
    const up = { w: 1440, h: 1920, tall: 208 };
    const p = see(up, moved(up, START, 30, 10));
    expect(p.band - see(up, START).band).toBe(10);
    expect(p.posX).toBe(0.5);
    const wide = { w: 6000, h: 1500, tall: 208 };
    const half = { at: 0.5, near: PLAIN };
    expect(see(wide, moved(wide, half, 10, 30)).x - see(wide, half).x).toBe(10);
    const fits = { w: 1560, h: 840, tall: 208 };
    expect(moved(fits, START, 30, 30)).toEqual(START);
  });

  it("reaches every edge and stops there", () => {
    const s = { w: 1440, h: 1920, tall: 208 };
    const from = zoomed(s, START, 4);
    const low = see(s, moved(s, from, 9999, 9999)).crop;
    expect([low.x, low.y]).toEqual([0, 0]);
    const { crop, k } = see(s, moved(s, from, -9999, -9999));
    expect((1440 - crop.x - crop.w) * k).toBeLessThan(1);
    expect((1920 - crop.y - crop.h) * k).toBeLessThan(1);
  });

  it("never jerks: a little more apart is a little nearer", () => {
    for (const [w, h] of SHAPES) {
      const s = { w, h, tall: 208 };
      let last = see(s, zoomed(s, START, 1.03));
      for (let zoom = 1.04; zoom <= 4; zoom += 0.01) {
        const now = see(s, zoomed(s, START, zoom));
        // how far a thing in the picture moves on the screen, at its worst
        for (const [px, py] of [[last.crop.x, last.crop.y], [last.crop.x + last.crop.w, last.crop.y + last.crop.h]])
          expect(Math.hypot(now.x + px * now.k - last.x - px * last.k, now.y + py * now.k - last.y - py * last.k)).toBeLessThan(3.5);
        last = now;
      }
    }
  });
});

describe("the greys it is made from", () => {
  /** lighter to the right and further down, so every place has its own grey */
  const slope = (w: number, h: number) => {
    const data = new Uint8ClampedArray(w * h * 4);
    for (let i = 0; i < w * h; i += 1) data.fill(Math.round(((i % w) / w) * 120 + (Math.floor(i / w) / h) * 120), i * 4, i * 4 + 4);
    return { data, width: w, height: h } as ImageData;
  };
  it("are the ones that belong in that place, at every depth", () => {
    const [w, h] = [1440, 1920];
    const all = depths(slope(w, h));
    expect(all.map((g) => g.w)).toEqual([1440, 720, 360]);
    for (const zoom of [1.05, 1.7, 2.63, 4]) {
      const p = chosen(w, h, 208, 0.3, { zoom, across: 0.7, hold: 0.4 });
      const light = lightAt(all, w, p.x, p.y, p.k, 208);
      for (const [x, y] of [[0, p.band], [155, p.band + 83], [80, p.band + 40]]) {
        const want = ((x + 0.5 - p.x) / p.k / w) * 120 + ((y + 0.5 - p.y) / p.k / h) * 120;
        expect(Math.abs(light[y * DOTS_W + x] - want)).toBeLessThan(2);
      }
    }
  });
  it("are black past the edge, unless the edge is to go on", () => {
    const g = { light: new Uint8Array(400).fill(200), w: 20, h: 20 };
    const lit = (on: boolean) => sampled(g, 10, 10, 1, 40, on);
    expect(lit(false)[0]).toBe(0);
    expect(lit(true)[0]).toBeCloseTo(200, 3);
    expect(lit(false)[20 * DOTS_W + 20]).toBeCloseTo(200, 3);
  });
});
