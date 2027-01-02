import { describe, expect, it } from "vitest";
import { composeYou } from "../sprites/compose";
import {
  MADE, type Piece, bikePieces, cabinNow, carouselPieces, domePieces, dressOf, horseAngle, housePieces, onHorse, onSlide,
  swingAtLean, swingLean, swingPieces, tramDoors, tramPieces, wheelPieces,
} from "../sprites/rides";

const DT = 1 / 30;
const you = dressOf(composeYou({} as never));
/** every one of them, as it is at `t` */
const SETS: [string, (t: number) => Piece[]][] = [
  ["swing", (t) => swingPieces(swingLean(t, 40 - t), t)], ["bicycle", (t) => bikePieces(t * 2, you)], ["carousel", carouselPieces], ["big wheel", wheelPieces],
  ["tram", (t) => tramPieces(tramDoors(t), t)], ["observatory", (t) => domePieces(Math.min(1, t / 3), t)], ["house", (t) => housePieces(true, Math.min(1, t))],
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
    expect(gap(onSlide("climb", 1), onSlide("peek", 0))).toBeLessThan(6);
    expect(gap(onSlide("peek", 1), onSlide("down", 0))).toBeLessThan(4.5);
    expect(gap(onSlide("down", 1), onSlide("land", 0))).toBeLessThan(5);
    expect(gap(onSlide("land", 1), onSlide("back", 0))).toBeLessThan(1);
    expect(gap(onSlide("back", 1), onSlide("climb", 0))).toBeLessThan(1);
  });

  it("holds the pedals with your feet, all the way round", () => {
    for (let rode = 0; rode < 4; rode += 0.1) {
      const now = bikePieces(rode, you);
      const shoes = now.filter((p) => p.name.startsWith(`limb#${you.shoe}2.6`));
      const pedals = now.filter((p) => p.name === "bike_pedal");
      expect(shoes.length).toBe(2);
      for (const p of pedals) expect(Math.min(...shoes.map((s) => Math.hypot(...s.at.map((v, k) => v - p.at[k]))))).toBeLessThan(2.2);
      for (const p of now.filter((q) => q.name.startsWith(`limb#${you.leg}`))) expect(p.long!).toBeLessThan(4.6);
    }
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
