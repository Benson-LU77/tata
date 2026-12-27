import { describe, expect, it } from "vitest";
import { DOTS_H, DOTS_W, cropFor, greyDots, photoName } from "../photo";

describe("a page's photo", () => {
  it("is a file of its own, named after the page and never listed as one", () => {
    expect(photoName("2026-12-27 Today.md")).toBe("photos/2026-12-27 Today.jpg");
    expect(photoName("journal/2026-12-27 Today.md")).toBe("photos/journal/2026-12-27 Today.jpg");
    expect(photoName("a.md").endsWith(".md")).toBe(false);
  });

  it("shows as much of the photo as the frame can hold, inside its edges", () => {
    for (const [w, h] of [[4000, 3000], [3000, 4000], [4000, 500], [100, 100], [500, 4000]]) {
      const c = cropFor(w, h);
      expect(c.w / c.h).toBeCloseTo(DOTS_W / DOTS_H, 6);
      expect(c.x).toBeGreaterThanOrEqual(0);
      expect(c.y).toBeGreaterThanOrEqual(0);
      expect(c.x + c.w).toBeLessThanOrEqual(w + 1e-6);
      expect(c.y + c.h).toBeLessThanOrEqual(h + 1e-6);
      expect(Math.abs(c.w - w) < 1e-6 || Math.abs(c.h - h) < 1e-6).toBe(true);
    }
  });

  it("gives a dim photo the whole range of greys", () => {
    const dim = Array.from({ length: 1600 }, (_, i) => 20 + (i % 40) * 2);
    const used = new Set(greyDots(dim, 40));
    expect([...used].sort()).toEqual([0, 1, 2, 3, 4, 5, 6]);
  });

  it("leaves a flat photo flat, and never leaves the palette", () => {
    for (const v of [0, 128, 255]) {
      const out = greyDots(new Array(64).fill(v), 8);
      expect(Math.max(...out) - Math.min(...out)).toBeLessThanOrEqual(1);
      expect(Math.max(...out)).toBeLessThanOrEqual(6);
    }
  });
});
