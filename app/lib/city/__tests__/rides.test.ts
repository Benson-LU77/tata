import { describe, expect, it } from "vitest";
import { onRealBike, pedalPoses } from "../sprites/bicycle";
import { DEFAULT_LOOK, composeYou } from "../sprites/compose";
import {
  MADE, type Piece, bikePieces, cabinNow, carouselPieces, domePieces, horseAngle, housePieces, onHorse, onSlide,
  swingAtLean, swingLean, swingPieces, tramDoors, tramPieces, wheelPieces,
} from "../sprites/rides";

const DT = 1 / 30;
/** every one of them, as it is at `t` */
const SETS: [string, (t: number) => Piece[]][] = [
  ["swing", (t) => swingPieces(swingLean(t, 40 - t), t)], ["bicycle", (t) => bikePieces(t * 2)], ["carousel", carouselPieces], ["big wheel", wheelPieces],
  ["tram", (t) => tramPieces(tramDoors(t), t)], ["observatory", (t) => domePieces(Math.min(1, t / 3), t)], ["house", () => housePieces()],
];

describe("what you can get on, from the street", () => {
  it.each(SETS)("%s is all made of something, and never jumps", (_, at) => {
    let was = at(0);
    for (let t = DT; t < 40; t += DT) {
      const now = at(t);
      for (const p of now) expect(MADE[p.name.split("#")[0]], p.name).toBeTypeOf("function");
      if (now.length === was.length) now.forEach((p, i) => expect(Math.hypot(...p.at.map((v, k) => v - was[i].at[k])), `${p.name} ${t}`).toBeLessThan(2.5));
      was = now;
    }
  });

  it("knows which cabin is yours, and only the one", () => {
    for (let since = 0; since < 60; since += 3.7) for (let t = since; t < since + 25; t += 2.3) {
      const yours = wheelPieces(t, since).filter((p) => p.name === "ferris_yours");
      expect(yours).toHaveLength(1);
      expect(yours[0].at[0]).toBeCloseTo(cabinNow(t, since).across, 5);
    }
    expect(wheelPieces(3).some((p) => p.name === "ferris_yours")).toBe(false);
  });
  it("keeps you in the cabin you got into", () => {
    for (const since of [0, 3.3, 17.1]) {
      expect(cabinNow(since, since).up).toBeLessThan(cabinNow(since + 10, since).up);
      for (let t = since; t < since + 20; t += 0.5) {
        const me = cabinNow(t, since);
        const near = Math.min(...wheelPieces(t).filter((p) => p.name === "ferris_cabin").map((p) => Math.abs(p.at[0] - me.across)));
        expect(near).toBeLessThan(1e-6);
      }
    }
  });

  it("swings out and back, and comes to rest", () => {
    const leans = Array.from({ length: 900 }, (_, i) => swingLean(i * DT, 30 - i * DT));
    expect(Math.max(...leans)).toBeGreaterThan(0.45);
    expect(Math.min(...leans)).toBeLessThan(-0.45);
    expect(Math.abs(leans[899])).toBeLessThan(0.02);
    expect(swingAtLean(0.5).up).toBeGreaterThan(swingAtLean(0).up);
  });

  it("goes up the ladder, over the top and down to the end of the slide without a gap", () => {
    const gap = (a: { across: number; up: number }, b: { across: number; up: number }) => Math.hypot(a.across - b.across, a.up - b.up);
    expect(gap(onSlide("climb", 1), onSlide("peek", 0))).toBeLessThan(1.7);
    expect(gap(onSlide("peek", 1), onSlide("down", 0))).toBeLessThan(1);
    expect(gap(onSlide("down", 1), onSlide("land", 0))).toBeLessThan(1);
    expect(gap(onSlide("land", 1), onSlide("back", 0))).toBeLessThan(1);
    expect(gap(onSlide("back", 1), onSlide("climb", 0))).toBeLessThan(1);
  });

  it("holds the pedals with your feet, all the way round", () => {
    const you = composeYou(DEFAULT_LOOK);
    const poses = pedalPoses(you);
    // from either side: the near foot is on the near pedal
    for (const [rel, side] of [[Math.PI / 2, 1], [-Math.PI / 2, -1]]) for (let rode = 0; rode < 4; rode += 0.15) {
      const pose = onRealBike(rel, rode);
      const rows = poses[pose.name];
      const near = bikePieces(rode).find((p) => p.name === "bike_pedal" && Math.sign(p.at[2]) === side)!;
      // ahead is to the right, and for the other side it is mirrored
      const [x, y] = [rows[0].length / 2 + near.at[0], rows.length + 1 - near.at[1]];
      const feet = rows.flatMap((r, j) => [...r].flatMap((ch, i) => (/[b-j]/.test(ch) ? [Math.hypot(i + 0.5 - x, j + 0.5 - y)] : [])));
      expect(Math.min(...feet), `${pose.name} ${rode}`).toBeLessThan(1.8);
    }
    for (const [name, rows] of Object.entries(poses)) expect(rows.join(""), name).toMatch(/^[.0a-j]+$/);
  });

  it("is on a horse, and its doors are shut while the tram is moving", () => {
    for (let t = 0; t < 20; t += 0.7) {
      const me = onHorse(t, 2);
      const a = horseAngle(t, 2);
      const horse = carouselPieces(t).filter((p) => p.name === "carousel_horse")[2];
      expect(Math.hypot(me.across - horse.at[0], me.near - horse.at[2])).toBeLessThan(2);
      expect(horse.turn![1]).toBeCloseTo(a);
    }
    for (let t = 0; t < 17; t += 0.5) expect(tramDoors(t)).toBe(0);
    expect(tramDoors(20)).toBe(1);
  });
});
