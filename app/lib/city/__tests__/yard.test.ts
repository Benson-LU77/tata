import { describe, expect, it } from "vitest";
import { cellMap, cellUnder, nearestCell } from "../moving";
import { petBeside, petStep, toysNear, type Pet, type PetWorld } from "../pet";
import { CELL, planCity } from "../plan";
import { terrainFor, TERRAIN_RES, T_CAPE, T_GRASS, T_PATH, T_PLAZA, T_VOID, T_WATER, type TerrainMap } from "../terrain";
import { capeOf, homeGround, isHome, nestHome, onCape, yardAt, type Yard } from "../yard";
import { setDown, settled } from "../../game/shop";

const cityOf = (months: number) => {
  const metrics = Array.from({ length: months }, (_, i) => {
    const date = new Date(Date.UTC(2025, i, 10)).toISOString().slice(0, 10);
    return { file: `${date}.md`, date, words: 100, mtime: 0 };
  });
  return planCity(metrics, Date.UTC(2025, months - 1, 11));
};
const MONTHS = Array.from({ length: 14 }, (_, i) => i + 1);
const under = (t: TerrainMap, x: number, z: number) =>
  t.data[Math.floor((z - t.minZ) * TERRAIN_RES) * t.w + Math.floor((x - t.minX) * TERRAIN_RES)];
const dry = (id: number) => id === T_CAPE || id === T_GRASS || id === T_PATH || id === T_PLAZA;
const matCorners = ({ mat: m }: Yard) => [-1, 1].flatMap((i) => [-1, 1].map((j) => ({ x: m.x + i * m.hw, z: m.z + j * m.hd })));
const standing = (y: Yard) => [y.bowl, y.sign, y.post, y.yarn, ...y.rails, ...matCorners(y)];

describe("the land your cat has", () => {
  it.each(MONTHS)("carries all of its things, on the free side of the newest month (%i)", (n) => {
    const { blocks, ...rest } = cityOf(n);
    const terr = terrainFor({ blocks, ...rest }, [], true);
    const here = blocks[blocks.length - 1];
    const cape = capeOf(blocks)!;
    const nest = nestHome(blocks);
    for (const p of [nest, ...standing(yardAt(nest, blocks))]) {
      expect(dry(under(terr, p.x, p.z)), `${p.x - here.x},${p.z - here.z}`).toBe(true);
      // off everybody's pavement, and no other month's
      for (const b of blocks) expect(Math.max(b.x - p.x, p.x - b.x - 21, b.z - p.z, p.z - b.z - 18)).toBeGreaterThan(3);
    }
    // joined on to the shore, with sea past it
    for (let x = here.x + (cape.side > 0 ? 21 : 0); Math.abs(x - cape.x) > 0.1; x += 0.05 * cape.side)
      expect(dry(under(terr, x, cape.z))).toBe(true);
    for (const [dx, dz] of [[cape.side, 0], [0, 1]])
      expect(under(terr, cape.x + dx * (cape.rx + 1), cape.z + dz * (cape.rz + 1))).toBe(T_WATER);
  });
  it("changes nothing else on the map", () => {
    const plan = cityOf(5);
    const [was, now] = [terrainFor(plan), terrainFor(plan, [], true)];
    const cape = capeOf(plan.blocks)!;
    for (const b of plan.blocks)
      for (let x = b.x - 2.5; x < b.x + 23.5; x += 0.5)
        for (let z = b.z - 2.5; z < b.z + 20.5; z += 0.5)
          if (!onCape(cape, x, z)) expect(dry(under(now, x + 0.1, z + 0.1))).toBe(dry(under(was, x + 0.1, z + 0.1)));
    expect(now.data.some((id) => id === T_VOID)).toBe(true);
  });
  it("is nowhere before there is a month", () => {
    expect(capeOf([])).toBeNull();
    expect(homeGround([])).toEqual([]);
  });
});

describe("the yard, moved", () => {
  const { blocks } = cityOf(3);
  const home = nestHome(blocks);
  it("fits on one day, whichever it is", () => {
    const nest = { x: blocks[0].x + 4.5, z: blocks[0].z + 4.5 };
    const y = yardAt(nest, blocks);
    expect(y.gate).toBeNull();
    for (const p of standing(y)) expect(Math.max(Math.abs(p.x - nest.x), Math.abs(p.z - nest.z))).toBeLessThanOrEqual(CELL / 2 + 0.06);
  });
  it("can always be put back, from anywhere on that land", () => {
    const room = homeGround(blocks);
    const cape = capeOf(blocks)!;
    for (const [dx, dz] of [[0, 0], [1.5, 1.5], [-1.5, -1.5], [2, 0]]) {
      const at = { x: cape.x + dx, z: cape.z + dz };
      expect(cellUnder(room, at)).toMatchObject(home);
      expect(nearestCell(room, at)).toMatchObject(home);
    }
    expect(cellUnder(room, { x: home.x - 12, z: home.z })).toBeNull();
    expect(isHome(room[0], blocks)).toBe(true);
    expect([...cellMap(room).data].filter((b) => b === 128)).toHaveLength(4);
    expect([...cellMap(room, room[0]).data].filter((b) => b === 255)).toHaveLength(4);
  });
  it("is kept as gone home, not as a missing entry", () => {
    const moved = setDown({}, "nest", { month: "2025-01", col: 2, row: 2 });
    const back = setDown(moved, "nest", { month: "", col: 0, row: 0 });
    expect(back.nest).toBeDefined();
    expect(settled(back, []).nest).toBeUndefined();
  });
});

describe("your cat, in and out of it", () => {
  const DT = 1 / 60;
  // both sides of a month, and every corner it may come from
  it.each([1, 6])("goes by the gate, and never through the fence or into the sea (%i months)", (n) => {
    const plan = cityOf(n);
    const { blocks } = plan;
    const terr = terrainFor(plan, [], true);
    const here = blocks[blocks.length - 1];
    const { side } = capeOf(blocks)!;
    const nest = nestHome(blocks);
    const yard = yardAt(nest, blocks);
    const gate = yard.gate!;
    const corner = { x: side > 0 ? here.x + 22.5 : here.x - 1.5, z: here.z + 19.5 };
    const world = (you: PetWorld["you"], t: number, resting: boolean): PetWorld => ({
      you, t, dt: DT, yaw: Math.PI / 4, close: 3, abreast: true, held: false, look: null, front: false, cost: () => 0, gate,
      toys: resting ? toysNear(you, nest, yard, { yarn: true, post: true, close: 3 }) : [],
    });
    for (const until of [3, 5, 9, 14, 22, 40]) {
      let t = 0;
      let p: Pet = petBeside(world({ ...corner, facing: 0, moving: false }, 0, true));
      const seen = new Set<string>();
      const step = (w: PetWorld) => {
        const was = p.at;
        p = petStep(p, w);
        t += DT;
        if (p.play?.since != null) seen.add(p.play.what);
        expect(dry(under(terr, p.at.x, p.at.z)), `${p.at.x},${p.at.z}`).toBe(true);
        expect(Math.hypot(p.at.x - was.x, p.at.z - was.z)).toBeLessThan(8 * DT);
        if ((was.x - gate.x) * (p.at.x - gate.x) < 0) {
          expect(p.at.z).toBeGreaterThan(gate.z0);
          expect(p.at.z).toBeLessThan(gate.z1);
        }
      };
      while (t < until) step(world({ ...corner, facing: 0, moving: false }, t, true));
      if (until === 40) expect([...seen]).toEqual(["yarn", "post", "mat", "nest"]);
      // and off you go, west or east along the south road
      for (let s = 0; s < 16; s += 1.1 * DT)
        step(world({ x: corner.x - side * s, z: corner.z, facing: (-side * Math.PI) / 2, moving: true }, t, false));
      expect(Math.hypot(p.at.x - corner.x + side * 16, p.at.z - corner.z)).toBeLessThan(2.5);
    }
  });
});
