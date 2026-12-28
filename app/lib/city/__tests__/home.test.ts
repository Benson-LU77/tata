/** your own house: on dry land beside the cat's, turning with the city, and a
 *  walk to the door that never goes through a wall */

import { describe, expect, it } from "vitest";
import { GOING_IN, beforeHouse, goingIn, homeLawn, homeOf, inDoorway, roundHouse, within } from "../home";
import { demoMetrics } from "../metrics";
import { HOME_SECONDS, aboard, goOn, headHome, indoors, setOut, wayTo, type Outing, type Spot } from "../outing";
import { petStep, type Pet } from "../pet";
import { CELL, planCity } from "../plan";
import { BLOCK_SPAN_Z, roadFrom } from "../residents";
import { COTTAGE_PX, HOUSE_SHEET, type HouseState, chimney, drawHouse, houseSeen, smokeSeen } from "../sprites/cottage";
import { inkAt } from "../sprites/ink";
import { SPRITES } from "../sprites/data";
import { strollSpot } from "../stroll";
import { TERRAIN_RES, T_CAPE, T_GRASS, T_PATH, T_PLAZA, T_WATER, terrainFor } from "../terrain";
import { capeOf, nestHome, onCape, plotOf, yardAt } from "../yard";

const monthsOf = (n: number) => planCity(Array.from({ length: n }, (_, i) => {
  const date = new Date(Date.UTC(2025, i, 10)).toISOString().slice(0, 10);
  return { file: `${date}.md`, date, words: 100, mtime: 0 };
}), Date.UTC(2025, n - 1, 11));
const NOW = new Date(2026, 11, 27, 14, 0).getTime();
const CITIES = [...[1, 2, 3, 4, 5, 7, 10, 14].map(monthsOf), planCity(demoMetrics(240, NOW), NOW, undefined, "2026-12-27")].map((plan) => {
  const terr = terrainFor(plan, [], true);
  const code = (p: Spot) => terr.data[Math.floor((p.z - terr.minZ) * TERRAIN_RES) * terr.w + Math.floor((p.x - terr.minX) * TERRAIN_RES)];
  return {
    plan, code, home: homeOf(plan.blocks)!, plot: plotOf(plan.blocks)!, cape: capeOf(plan.blocks)!,
    dry: (p: Spot) => [T_CAPE, T_GRASS, T_PATH, T_PLAZA].includes(code(p)),
    land: (p: Spot) => [T_GRASS, T_PATH, T_PLAZA].includes(code(p)),
    block: plan.blocks[plan.blocks.length - 1],
  };
});
const along = (from: Spot, path: Spot[], each: (p: Spot) => void) => {
  let a = from;
  for (const b of path) {
    const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.1));
    for (let k = 1; k <= n; k += 1) each({ x: a.x + ((b.x - a.x) * k) / n, z: a.z + ((b.z - a.z) * k) / n });
    a = b;
  }
};

describe("the land it stands on", () => {
  it("is dry under all of the house, off everybody's road, and not the cat's", () => {
    for (const { plan, dry, home, plot, cape } of CITIES) {
      for (const i of [-1.7, 0, 1.7]) for (const j of [-1.5, 0, 1.5]) {
        const p = { x: home.x + i, z: home.z + j };
        expect(dry(p)).toBe(true);
        expect(onCape(plot, p.x, p.z)).toBe(true);
        for (const b of plan.blocks) expect(Math.max(b.x - p.x, p.x - b.x - 21, b.z - p.z, p.z - b.z - 18)).toBeGreaterThan(3);
      }
      for (let x = -4; x <= 4; x += 0.2) for (let z = -4; z <= 4; z += 0.2) {
        const p = { x: cape.x + x, z: cape.z + z };
        if ((p.x - cape.root) * cape.side > 0) expect(onCape(cape, p.x, p.z) && onCape(plot, p.x, p.z)).toBe(false);
      }
    }
  });
  it("has sea past it, and joins on to the shore", () => {
    for (const { code, dry, plot, block } of CITIES) {
      expect(code({ x: plot.x + plot.side * (plot.rx + 0.8), z: plot.z })).toBe(T_WATER);
      for (let x = block.x + (plot.side > 0 ? 7 * CELL : 0); Math.abs(x - plot.x) > 0.1; x += 0.05 * plot.side) expect(dry({ x, z: plot.z })).toBe(true);
    }
  });
  it("is nowhere before there is a month", () => {
    expect(homeOf([])).toBeNull();
    expect(homeLawn([])).toBeNull();
  });
});

describe("the way home", () => {
  it("is dry, and never through a wall, from the road, the cat's yard and all round", () => {
    for (const { plan, dry, land, home, plot, block } of CITIES) {
      const lawn = homeLawn(plan.blocks)!;
      const street = roadFrom(plan, plan.blocks.length - 1, { x: block.x, z: block.z + BLOCK_SPAN_Z + 1 });
      const nest = nestHome(plan.blocks);
      const yard = strollSpot(plan, [], { x: nest.x + 1.7 * plot.side, z: nest.z + 1.9 }, land, true)!;
      const round = [-1, 0, 1].flatMap((i) => [-1, 0, 1].map((j) => strollSpot(plan, [], { x: home.x + i * 2.4, z: home.z + j * 2.2 }, land, true))).filter((p) => p !== null);
      expect(round.length).toBeGreaterThan(5); // a corner or two is the sea
      for (const p of round) {
        expect(p.yard).toBe(true);
        expect(lawn.has(p)).toBe(true);
      }
      const spots = [street, yard, home.step, ...round];
      for (const from of spots) for (const to of spots) {
        if (from === to) continue;
        const wet: Spot[] = [];
        const inWall: Spot[] = [];
        const path = wayTo(plan, [], from, to);
        expect(path[path.length - 1]).toMatchObject({ x: to.x, z: to.z });
        along(from, path, (p) => {
          if (!dry(p)) wet.push(p);
          if (within(home, p, 0.3)) inWall.push(p);
        });
        expect({ wet, inWall }).toEqual({ wet: [], inWall: [] });
      }
    }
  });
  it("comes out of the doorway by the step", () => {
    const { home } = CITIES[0];
    const back = { x: home.x + 0.3, z: home.z - 2.1 };
    expect(roundHouse(home, home.sill, back)[0]).toEqual(home.step);
  });
});

describe("being in", () => {
  const { plan, home, block } = CITIES[2];
  const at = plan.blocks.length - 1;
  const from = roadFrom(plan, at, { x: block.x, z: block.z + BLOCK_SPAN_Z + 1 });
  it("is a while out of sight, in at the door and out by it", () => {
    let o: Outing = setOut("house", plan, [], from, home.step, 0);
    let t = 0;
    let was = from;
    const opened: string[] = [];
    let gone = 0;
    for (; t < 200; t += 1 / 30) {
      const n = goOn(o, plan, [], at, t, 1 / 30);
      o = n.outing;
      expect(Math.hypot(n.pose.x - was.x, n.pose.z - was.z)).toBeLessThan(0.2);
      was = { x: n.pose.x, z: n.pose.z };
      if (indoors(o, t)) gone += 1 / 30;
      const state = indoors(o, t) ? "home" : inDoorway(home, n.pose) ? "open" : "shut";
      if (opened[opened.length - 1] !== state) opened.push(state);
      if (n.done) break;
    }
    expect(opened).toEqual(["shut", "open", "home", "open", "shut"]);
    expect(gone).toBeGreaterThan(HOME_SECONDS - GOING_IN - 0.2);
    expect(gone).toBeLessThan(HOME_SECONDS + 0.2);
  });
  it("lets you out when asked", () => {
    const o: Outing = { ...setOut("house", plan, [], from, home.step, 0), phase: "there", path: [], at: goingIn(home, 9), since: 0 };
    expect(aboard(o)).toBe(true);
    expect(headHome(o, plan, [], at, 9).path[0]).toEqual(home.step);
  });
  it("has the cat wait outside, and not by way of its own gate", () => {
    const gate = yardAt(nestHome(plan.blocks), plan.blocks).gate!;
    let cat: Pet | null = null;
    let o: Outing = setOut("house", plan, [], from, home.step, 0);
    for (let t = 0; t < 40; t += 1 / 30) {
      const n = goOn(o, plan, [], at, t, 1 / 30);
      o = n.outing;
      cat = petStep(cat, {
        you: n.pose, yaw: Math.PI / 4, t, dt: 1 / 30, close: 3, abreast: false, held: false, look: null, front: false,
        toys: [], gate, cost: (p) => (within(home, p, 0.3) ? 50 : 0),
      });
      expect(within(home, cat.at, -0.05)).toBe(false);
      if (cat.at.x > gate.x) expect(cat.at.z).toBeLessThan(gate.z0 - 2);
    }
    expect(indoors(o, 40)).toBe(true);
    expect(Math.hypot(cat!.at.x - home.sill.x, cat!.at.z - home.sill.z)).toBeLessThan(1.6);
  });
});

describe("how it looks", () => {
  const sheet = (yaw: number, state: HouseState) => {
    const data = new Uint8Array(HOUSE_SHEET * HOUSE_SHEET * 4);
    const view = drawHouse(data, yaw, state);
    const ink = (x: number, y: number) => (data[(y * HOUSE_SHEET + x) * 4 + 3] === 255 ? -1 : data[(y * HOUSE_SHEET + x) * 4 + 3] >> 3);
    return { ...view, all: Array.from({ length: view.h }, (_, y) => Array.from({ length: view.w }, (_x, x) => ink(x, y))) };
  };
  it("is found by a finger from every side the city rests on, where it is drawn", () => {
    for (let i = -8; i < 16; i += 1) {
      const yaw = (i * Math.PI) / 4;
      const seen = houseSeen(yaw);
      const now = sheet(yaw, "shut");
      expect(seen.foot).toBe(now.foot);
      expect(SPRITES[seen.name].map((r) => [...r].map((c) => (c === "." ? -1 : inkAt(c))))).toEqual(now.all);
    }
  });
  it("stays put while the city turns: a little turn changes a little", () => {
    const off = (a: number[][], b: number[][]) => {
      let n = 0;
      let of = 0;
      for (let y = 0; y < Math.max(a.length, b.length); y += 1) for (let x = 0; x < a[0].length; x += 1) {
        const [p, q] = [a[y]?.[x] ?? -1, b[y]?.[x] ?? -1];
        if (p >= 0 || q >= 0) of += 1;
        if ((p >= 0) !== (q >= 0)) n += 1; // its shape, whatever the ink
      }
      return n / of;
    };
    let was = sheet(0, "shut").all;
    for (let d = 1; d <= 360; d += 1) {
      const now = sheet((d * Math.PI) / 180, "shut").all;
      expect(off(was, now), `${d}`).toBeLessThan(0.06);
      was = now;
    }
    // and half way to the next rest it is neither the one nor the other
    const half = sheet(Math.PI / 8, "shut").all;
    for (const rest of [0, Math.PI / 4]) expect(off(half, sheet(rest, "shut").all)).toBeGreaterThan(0.08);
  });
  it("fits its sheet from anywhere, and has light in a window from every corner", () => {
    for (let d = 0; d < 360; d += 5) for (const state of ["shut", "open", "home"] as const) {
      const { all } = sheet((d * Math.PI) / 180, state);
      expect(Math.max(...all[0], ...all.map((r) => Math.max(r[0], r[r.length - 1])))).toBe(-1);
      expect(all.flat().some((c) => c === inkAt("f"))).toBe(true);
      expect(all.flat().every((c) => c < 20)).toBe(true);
    }
  });
  it("smokes all the time, and more when you are in", () => {
    const ink = (home: boolean) => Array.from({ length: 16 }, (_, k) => COTTAGE_PX[smokeSeen(k / 5, home)].join("").replace(/\./g, "").length);
    expect(Math.min(...ink(false))).toBeGreaterThan(40);
    expect(Math.min(...ink(true))).toBeGreaterThan(Math.max(...ink(false)));
    expect(chimney.up).toBeGreaterThan(30);
  });
  it("is behind whoever is on the side you see, and in front of the rest", () => {
    const { home } = CITIES[0];
    for (let i = 0; i < 8; i += 1) {
      const yaw = (i * Math.PI) / 4;
      const by = (d: number) => ({ x: home.x + Math.sin(yaw) * d, z: home.z + Math.cos(yaw) * d });
      expect(beforeHouse(home, by(-2.2), yaw, 0.62)).toBe(0);
      // as near as the nearest corner of the walls, at least
      const corner = (Math.abs(Math.sin(yaw)) * 1.45 + Math.abs(Math.cos(yaw)) * 1.15) * Math.cos(0.62);
      expect(1.9 * Math.cos(0.62) + beforeHouse(home, by(1.9), yaw, 0.62)).toBeGreaterThan(corner);
    }
    expect(beforeHouse(home, home.step, Math.PI / 4, 0.62)).toBeGreaterThan(0);
  });
});
