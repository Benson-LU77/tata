import { describe, expect, it } from "vitest";
import { beforeHouse } from "../home";
import { demoMetrics } from "../metrics";
import { screenShows, screenSpot, screenView, screenWay } from "../pictures";
import { CELL, planCity } from "../plan";
import { cinemaFrame, cinemaSeat, drawCinema } from "../sprites/cinema";
import { NEST_SIZE, NEST_WAY, type NestArt, drawNest } from "../sprites/nest";
import { composePet } from "../sprites/pet";
import { SHEET, type View, onSheet } from "../sprites/round";
import { yardAt } from "../yard";

const FRAMES = 8;
const pet = composePet();
const data = new Uint8Array(SHEET * SHEET * 4);
const shape = (view: View) => Array.from({ length: SHEET * SHEET }, (_, i) => onSheet(data, view, i % SHEET, Math.floor(i / SHEET)));
const inks = () => new Set([...data].filter((v, i) => i % 4 === 3 && v !== 255).map((v) => v >> 3));
const THINGS: [string, (yaw: number) => View][] = [
  ["cinema", (yaw) => drawCinema(data, yaw, 2)],
  ["box", (yaw) => drawNest(data, yaw, "orn_petbox", null)],
  ["cat in the box", (yaw) => drawNest(data, yaw, "orn_petbox", pet.pet_S_i)],
  ["house", (yaw) => drawNest(data, yaw, "orn_pethouse", null)],
  ["cat in the house", (yaw) => drawNest(data, yaw, "orn_pethouse", pet.pet_S_shut)],
];

describe("what stays put while the city turns", () => {
  it("turns a little at a time, and never runs off its sheet", () => {
    for (const [name, draw] of THINGS) {
      let was = shape(draw(0));
      for (let d = 3; d <= 360; d += 3) {
        const view = draw((d * Math.PI) / 180);
        const now = shape(view);
        const all = now.filter((on, i) => on || was[i]).length;
        const off = now.filter((on, i) => on !== was[i]).length;
        expect(off / all, `${name} ${d}`).toBeLessThan(0.3);
        expect(now.some((on, i) => on && (i % SHEET === 0 || i % SHEET === view.w - 1 || i < SHEET)), `${name} ${d}`).toBe(false);
        expect(view.h).toBeLessThan(SHEET);
        was = now;
      }
    }
  });

  it("is grey, but for the bell on the cat", () => {
    for (const [name, draw] of THINGS) for (let i = 0; i < 8; i += 1) {
      draw((i * Math.PI) / 4);
      if (!name.startsWith("cat")) expect(Math.max(...inks()), name).toBeLessThan(10);
    }
    drawNest(data, NEST_WAY, "orn_pethouse", pet.pet_S_i);
    expect(Math.max(...inks())).toBeGreaterThan(9);
  });

  it("the cat shows in its doorway from the front, and not through the back wall", () => {
    const with_ = (yaw: number, art: NestArt) => {
      drawNest(data, yaw, art, null);
      const empty = data.slice();
      drawNest(data, yaw, art, pet.pet_S_i);
      return data.filter((v, i) => v !== empty[i]).length;
    };
    for (const by of [-Math.PI / 4, 0, Math.PI / 4]) expect(with_(NEST_WAY + by, "orn_pethouse")).toBeGreaterThan(30);
    expect(with_(NEST_WAY + Math.PI, "orn_pethouse")).toBe(0);
    for (let i = 0; i < 8; i += 1) expect(with_((i * Math.PI) / 4, "orn_petbox")).toBeGreaterThan(60);
  });

  it("what stands behind the cat's house, a little to the side, stays behind it", () => {
    const bed = { x: 0, z: 0, way: NEST_WAY, ...NEST_SIZE.orn_pethouse };
    const post = yardAt({ x: 0, z: 0 }, []).post;
    expect(beforeHouse(bed, { x: 0.1, z: -1.3 }, Math.PI / 4, 0.62)).toBe(0);
    expect(beforeHouse(bed, post, Math.PI / 4, 0.62)).toBe(0);
    // and from the other side of the yard it is the house that is behind
    expect(beforeHouse(bed, { x: 0.1, z: -1.3 }, (Math.PI * 5) / 4, 0.62)).toBeGreaterThan(0);
  });

  it("whoever is before the cat's house is drawn before it, and nobody behind it", () => {
    for (const art of ["orn_petbox", "orn_pethouse"] as const) {
      const bed = { x: 5, z: 9, way: NEST_WAY, ...NEST_SIZE[art] };
      for (let yaw = 0; yaw < 6.3; yaw += 0.2) {
        const at = (far: number) => ({ x: 5 + Math.sin(yaw) * far, z: 9 + Math.cos(yaw) * far });
        expect(beforeHouse(bed, at(-1.4), yaw, 0.62)).toBe(0);
        expect(beforeHouse(bed, at(bed.hw + 0.35), yaw, 0.62) + (bed.hw + 0.35) * Math.cos(0.62)).toBeGreaterThan(bed.hw * Math.cos(0.62));
      }
    }
  });
});

describe("the cinema", () => {
  it("shows every frame it has, and no other", () => {
    const seen = new Set(Array.from({ length: 64 / 0.05 }, (_, i) => cinemaFrame(i * 0.05)));
    expect([...seen].sort((a, b) => a - b)).toEqual(Array.from({ length: FRAMES }, (_, i) => i));
    const films = [...seen].map((n) => {
      drawCinema(data, 0, n);
      return data.join("");
    });
    expect(new Set(films).size).toBe(FRAMES);
    expect(Math.abs(cinemaSeat.x)).toBeLessThan(2);
  });

  const tower = (x: number, z: number, floors = 12) => ({ x, z, half: 1.1, floors });
  const here = { x: 0, z: 0 };
  const SE = Math.PI / 4;

  it("faces the way the city opens, unless a tower is in front of it there", () => {
    expect(screenWay([], here)).toBe(SE);
    expect(screenShows([], here, SE, SE)).toBe(1);
    expect(screenShows([], here, SE, SE + Math.PI)).toBe(0); // the back of it
    const wall = [tower(CELL, CELL), tower(CELL, 0), tower(0, CELL)];
    expect(screenShows(wall, here, SE, SE)).toBeLessThan(0.5);
    const way = screenWay(wall, here);
    expect(way).not.toBe(SE);
    expect(screenShows(wall, here, way, way)).toBe(1);
    // a low house in front is nothing
    expect(screenWay([tower(CELL, CELL, 1)], here)).toBe(SE);
  });

  it("has you look from where the film shows, by the short way round, and leaves you be when it does", () => {
    for (const yaw of [0, SE, SE * 2]) expect(screenView([], here, SE, yaw)).toBe(yaw);
    expect(screenView([], here, SE, SE * 5)).toBeCloseTo(SE);
    expect(screenView([], here, SE, SE * 8 - SE)).toBeCloseTo(SE * 9);
    expect(screenView([], here, -SE, SE * 4 + SE * 8)).toBeCloseTo(SE * 15);
    const side = [tower(CELL * 1.2, 0)];
    expect(screenShows(side, here, SE, SE * 2)).toBeLessThan(0.8);
    expect(screenView(side, here, SE, SE * 2)).toBeCloseTo(SE);
  });

  it("finds a day in a month half written where the whole screen shows", () => {
    const now = Date.UTC(2026, 11, 29, 12);
    const plan = planCity(demoMetrics(90, now), now);
    for (const b of plan.blocks) {
      const free = Array.from({ length: 42 }, (_, i) => ({ x: b.x + ((i % 7) + 0.5) * CELL, z: b.z + (Math.floor(i / 7) + 0.5) * CELL }))
        .filter((c) => !plan.lots.some((l) => Math.hypot(l.x - c.x, l.z - c.z) < 1.5));
      const at = screenSpot(plan.lots, free, () => 0)!;
      const best = Math.max(...free.map((c) => screenShows(plan.lots, c, SE, SE)));
      expect(best).toBeGreaterThan(0.9);
      expect(screenShows(plan.lots, at, SE, SE)).toBeGreaterThan(best - 0.06);
      expect(screenWay(plan.lots, at)).toBe(SE);
      // and wherever you put it yourself, it turns to the best there is
      for (const c of free) {
        const way = screenWay(plan.lots, c);
        expect(screenShows(plan.lots, c, way, way)).toBeGreaterThanOrEqual(Math.min(0.8, screenShows(plan.lots, c, SE, SE)));
      }
    }
    expect(screenSpot(plan.lots, [], () => 0)).toBeNull();
  });
});
