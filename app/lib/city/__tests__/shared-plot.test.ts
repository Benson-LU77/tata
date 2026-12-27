/**
 * Several pages on one day share a plot. Each used to be cut into the wings
 * and annexes of a full-size tower, four pixels wide apiece, and its door
 * and windows ran into each other.
 */

import { describe, expect, it } from "vitest";
import { ARCH_CHAPEL, planCity } from "../plan";
import type { NoteMetric } from "../layout";
import { massing } from "../voxel";

const noon = new Date("2026-08-10T12:00:00").getTime();
const page = (i: number, words: number): NoteMetric => ({
  file: `2026-08-10 ${i}.md`,
  date: "2026-08-10",
  words,
  mtime: noon,
  links: [],
  tags: [],
});
const city = (pages: NoteMetric[]) =>
  planCity(pages, noon, Object.fromEntries(pages.map((p) => [p.file, 0])));

describe("pages that share a plot", () => {
  const sizes = [0, 12, 80, 200, 500, 1200, 3000];

  it("each stand as one building, wide enough for a door and two windows", () => {
    for (const words of sizes) {
      for (const count of [2, 3, 4]) {
        for (const lot of city(Array.from({ length: count }, (_, i) => page(i, words))).lots) {
          const feet = massing(lot).filter((b) => b.y === 0);
          expect(new Set(feet.map((b) => `${b.x},${b.z}`)).size).toBe(1);
          for (const b of feet) expect(Math.min(b.w, b.d)).toBeGreaterThan(0.9);
        }
      }
    }
  });

  it("keep off each other's ground", () => {
    for (const words of sizes) {
      const reach = city([0, 1, 2, 3].map((i) => page(i, words))).lots.map((lot) =>
        massing(lot).map((b) => ({ x0: b.x - b.w / 2, x1: b.x + b.w / 2, z0: b.z - b.d / 2, z1: b.z + b.d / 2 })),
      );
      for (let a = 0; a < reach.length; a += 1)
        for (let b = a + 1; b < reach.length; b += 1)
          for (const p of reach[a])
            for (const q of reach[b])
              expect(p.x0 < q.x1 && q.x0 < p.x1 && p.z0 < q.z1 && q.z0 < p.z1).toBe(false);
    }
  });

  it("leave a day's only page, and the shapes that were earned, as they were", () => {
    expect(city([page(0, 80)]).lots[0].shared).toBeUndefined();
    const lot = city([page(0, 80), page(1, 80)]).lots[0];
    expect(massing({ ...lot, arch: ARCH_CHAPEL }).some((b) => b.part === "house")).toBe(false);
  });
});
