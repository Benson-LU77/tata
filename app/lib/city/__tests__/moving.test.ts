import { describe, expect, it } from "vitest";
import { cellMap, nearestCell, openCells } from "../moving";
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
