import { describe, expect, it } from "vitest";
import { cellMap, cellUnder, nearestCell, openCells, openingLean, tether } from "../moving";
import { CELL, type CityPlan } from "../plan";

const plan = {
  blocks: [{ month: "2026-11", x: 0, z: 0 }, { month: "2026-12", x: -30, z: 24 }],
  lots: [{ x: 1.5, z: 1.5 }],
  tonight: { x: 4.5, z: 1.5 },
} as unknown as CityPlan;
const has = (cells: { x: number; z: number }[], x: number, z: number) => cells.some((c) => c.x === x && c.z === z);

describe("putting things down", () => {
  it("keeps off buildings, tonight's plot and what already stands", () => {
    const cells = openCells(plan, [{ x: 7.9, z: 1.2 }]);
    expect(cells).toHaveLength(84 - 3);
    for (const x of [1.5, 4.5, 7.5]) expect(has(cells, x, 1.5)).toBe(false);
    expect(has(cells, 10.5, 1.5)).toBe(true);
  });
  it("lands on the nearest open day, or nowhere when none is near", () => {
    const cells = openCells(plan, []);
    expect(nearestCell(cells, { x: 7, z: 2 })).toEqual({ x: 7.5, z: 1.5 });
    expect(nearestCell(cells, { x: 60, z: 60 })).toBeNull();
    expect(nearestCell([], { x: 0, z: 0 })).toBeNull();
    expect(cellUnder(cells, { x: 8.9, z: 0.1 })).toEqual({ x: 7.5, z: 1.5 });
    expect(cellUnder(cells, { x: 2, z: 2 })).toBeNull();
  });
  it("gives the ground one byte for every open day, west of zero too", () => {
    const cells = openCells(plan, []);
    const map = cellMap(cells);
    expect(map.data.filter(Boolean)).toHaveLength(cells.length);
    const at = (x: number, z: number) => map.data[(Math.floor(z / CELL) - map.minZ) * map.w + Math.floor(x / CELL) - map.minX];
    expect(at(-28.5, 25.5)).toBe(128);
    expect(at(1.5, 1.5)).toBe(0);
  });
});

describe("the camera's leash", () => {
  const far = { x: 200, z: -90 };
  it("lets you wander the city and its shore, and no further", () => {
    const home = { x: 10, z: 9 };
    expect(tether(plan, { x: 23, z: -4 }, home)).toEqual({ x: 23, z: -4 });
    expect(tether(plan, far, home)).toEqual({ x: 27, z: -6 });
  });
  it("does not snap back a shot that was out there already", () => {
    expect(tether(plan, { x: 190, z: -90 }, far)).toEqual({ x: 190, z: -90 });
    expect(tether(plan, { x: 210, z: -90 }, far)).toEqual(far);
    expect(tether({ ...plan, blocks: [] }, far, { x: 0, z: 0 })).toEqual(far);
  });
});

describe("where the city opens", () => {
  const yaw = Math.PI / 4;
  const across = (p: { x: number; z: number }, lean: number) => Math.abs((p.x - p.z) * Math.SQRT1_2 * (1 - lean));
  it("keeps tonight's plot inside a phone, wherever in the month it is", () => {
    for (const [pages, half] of [[1, 4.9], [5, 4.9], [9, 6.6], [14, 6.6], [40, 6.6], [3, 4.3]])
      for (let col = 0; col < 7; col++) for (let row = 0; row < 6; row++) {
        const from = { x: (col - 3) * 3, z: (row - 2.5) * 3 };
        const lean = openingLean(from, pages, yaw, half);
        expect(across(from, lean), `${pages} pages, ${col},${row}`).toBeLessThanOrEqual(half - 3 + 1e-6);
        expect(lean).toBeLessThanOrEqual(1);
      }
  });
  it("leaves a wide window as it was", () => {
    expect(openingLean({ x: -9, z: 6 }, 5, yaw, 17)).toBe(0.45);
    expect(openingLean({ x: 0, z: 0 }, 5, yaw, 4.9)).toBe(0.45);
  });
});
