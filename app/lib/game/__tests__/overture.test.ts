import { describe, expect, it } from "vitest";
import { phrasesOf } from "../../../components/spoken-line";
import { FOCUS_VIEW, HERO_SPEED, HERO_STOP_S, MEET_GAP, PHASE_PER_UNIT, STRIDE, SWEEP_VIEW, approachFocus, approachWalk, heroAt, overtureShot, sweepFrom, wonderLook } from "../../city/overture";
import { MAIL_HEADROOM, mailFrames } from "../letter";
import { MAIL_ICON } from "../icons";
import { STAR_PAL } from "../star";
import * as star from "../star";

const hero = { x: 60, z: 50 };
const centre = (b: { x: number; z: number }) => ({ x: b.x + 10.5, z: b.z + 9 });

describe("the opening shot", () => {
  it("starts over the month furthest from you and ends on you", () => {
    const from = sweepFrom([{ x: 0, z: 0 }, { x: 30, z: 0 }, { x: 50, z: 30 }], centre, hero);
    expect(from).toEqual({ x: 10.5, z: 9 });
    expect(overtureShot(0, from, hero)).toEqual({ ...from, view: SWEEP_VIEW });
    const end = overtureShot(1, from, hero);
    expect([end.x, end.z]).toEqual([hero.x, hero.z]);
    expect(end.view).toBeCloseTo(FOCUS_VIEW, 6);
  });

  it("never travels absurdly far, however old the city is", () => {
    const from = sweepFrom([{ x: 0, z: -2000 }], centre, hero);
    expect(Math.hypot(from.x - hero.x, from.z - hero.z)).toBeCloseTo(95, 6);
  });

  it("sweeps first and closes in second, each in one direction", () => {
    const from = { x: 0, z: 0 };
    let last = overtureShot(0, from, hero);
    for (let p = 0.01; p <= 1; p += 0.01) {
      const s = overtureShot(p, from, hero);
      expect(s.x).toBeGreaterThanOrEqual(last.x);
      expect(s.view).toBeLessThanOrEqual(last.view);
      if (p < 0.42) expect(s.view).toBe(SWEEP_VIEW);
      last = s;
    }
  });

  it("walks you to your mark with your feet on the ground", () => {
    expect(heroAt(Infinity, hero).moving).toBe(false);
    expect(heroAt(0, hero)).toMatchObject({ x: hero.x, z: hero.z, moving: false });
    const a = heroAt(HERO_STOP_S + 2, hero);
    const b = heroAt(HERO_STOP_S + 1, hero);
    expect(a.x - b.x).toBeCloseTo(HERO_SPEED, 6);
    expect((b.phase - a.phase) / (a.x - b.x)).toBeCloseTo(PHASE_PER_UNIT, 6);
    expect(PHASE_PER_UNIT * STRIDE).toBeCloseTo(Math.PI * 2, 6);
  });

  it("has you stop, then turn, before the camera rests, with no stray stride", () => {
    const step = (p: number) => ((Math.floor(p / (Math.PI / 2)) % 4) + 4) % 4;
    // the last thing before the mark is a stride, and the mark is feet together
    expect(step(heroAt(HERO_STOP_S + 0.05, hero).phase)).toBe(0);
    expect(heroAt(HERO_STOP_S, hero).moving).toBe(false);
    expect(heroAt(HERO_STOP_S - 0.1, hero).facing).toBeCloseTo(-Math.PI / 2);
    expect(heroAt(0.5, hero, 0.7).facing).toBe(0.7);
    // never a half turn at once: you always come back to the front between
    for (let e = 0; e < 7; e += 0.05) expect(Math.abs(wonderLook(e + 0.05) - wonderLook(e))).toBeLessThan(1.4);
  });
});

describe("the guide walking over", () => {
  const at = (d: number) => approachFocus({ x: hero.x - d, z: hero.z }, hero);

  it("frames the place you will both stand, however far off they start", () => {
    for (const d of [18, 7, 3, MEET_GAP]) expect(hero.x - at(d).x).toBeCloseTo(MEET_GAP / 2, 6);
    expect(at(0)).toEqual(hero);
  });

  it("moves once and never comes back: you stay in the middle of the picture", () => {
    for (let d = 18; d > MEET_GAP; d -= 0.05) expect(at(d).x).toBeCloseTo(at(18).x, 6);
    // a phone shows about three units either side of you
    expect(hero.x - at(18).x).toBeLessThan(1);
  });

  it("starts out of the picture and never keeps you waiting", () => {
    for (const half of [3, 3.3, 4, 8, 12]) {
      const { reach, speed } = approachWalk(half);
      expect(reach * Math.SQRT1_2).toBeGreaterThan(half);
      expect(reach / speed).toBeLessThan(7.1);
    }
  });
});

describe("the letter being opened", () => {
  it("begins as the sealed envelope and keeps one canvas throughout", () => {
    const frames = mailFrames();
    expect(frames[0].slice(MAIL_HEADROOM)).toEqual(MAIL_ICON);
    for (const rows of frames) {
      expect(rows.length).toBe(MAIL_ICON.length + MAIL_HEADROOM);
      for (const r of rows) expect(r.length).toBe(MAIL_ICON[0].length);
    }
  });
});

describe("the star's drawings", () => {
  it("are rectangular and stay inside the palette", () => {
    for (const [name, rows] of Object.entries(star)) {
      if (name === "STAR_PAL") continue;
      for (const r of rows) {
        expect(r.length, name).toBe(rows[0].length);
        for (const ch of r) if (ch !== ".") expect(STAR_PAL[ch.charCodeAt(0) - 48], name + ch).toBeDefined();
      }
    }
  });
});

describe("a spoken line", () => {
  it("turns at its own punctuation and loses nothing", () => {
    expect(phrasesOf("住在裡面的人。空著的格子點下去，那一頁就是你的。")).toEqual(["住在裡面的人。", "空著的格子點下去，", "那一頁就是你的。"]);
    expect(phrasesOf("……這裡是哪裡？")).toEqual(["……這裡是哪裡？"]);
    for (const s of ["Hey — over here!", "Tata?", "那——要現在開始寫嗎？", "。"]) expect(phrasesOf(s).join("")).toBe(s);
  });
});
