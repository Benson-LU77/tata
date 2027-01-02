import { describe, expect, it } from "vitest";
import { buildAtlas } from "../sprites/atlas";
import { DRIPS, LID, wetName } from "../sprites/brolly";
import { composeYou, DEFAULT_LOOK } from "../sprites/compose";
import { finerSheet, keepsItsFace } from "../sprites/fine";
import { CITIZENS, composeCitizens } from "../npc";
import { composePet } from "../sprites/pet";
import { outingFrames } from "../outing";

const you = composeYou(DEFAULT_LOOK);
const all = { ...you, ...outingFrames(you), ...composeCitizens(), ...composePet() };
const dry = buildAtlas(all);
const wet = buildAtlas(all, true);

describe("out in the rain", () => {
  it("everybody has an umbrella whichever way they turn, through the step and through a blink", () => {
    for (const who of ["you", ...CITIZENS.map((_, i) => `npc${i}`)]) {
      for (const pose of ["S_i", "S_a", "S_b", "S_i_blink", "E_i", "E_a", "E_b", "N_i", "N_a", "N_b"]) {
        for (let f = 0; f < DRIPS; f += 1) expect(wet.frames[wetName(`${who}_${pose}`, f)], `${who} ${pose} ${f}`).toBeTruthy();
      }
    }
  });
  it("nobody else is given one", () => {
    for (const n of ["cat_S_i", "pet_S_i", "dog_E_a", "you_up_S", "hero_bench"]) expect(wetName(n, 0)).toBe(n);
  });
  it("the feet stay where they were, and the umbrella is over the head", () => {
    const ink = (a: typeof wet, name: string) => {
      const f = a.frames[name];
      const at = (x: number, y: number) => a.data[((f.y + y) * a.size + f.x + x) * 4 + 3] !== 255;
      return { f, row: (y: number) => Array.from({ length: f.w }, (_, x) => at(x, y)) };
    };
    for (const pose of ["S_i", "E_i", "N_i"]) {
      const [plain, under] = [ink(dry, `npc0_${pose}`), ink(wet, wetName(`npc0_${pose}`, 0))];
      const mid = (r: boolean[]) => (r.indexOf(true) + r.lastIndexOf(true) + 1 - r.length) / 2;
      expect(Math.abs(mid(plain.row(plain.f.h - 1)) - mid(under.row(under.f.h - 1))), pose).toBeLessThanOrEqual(1);
      const top = Array.from({ length: under.f.h }, (_, y) => y).find((y) => under.row(y).some(Boolean))!;
      expect(under.f.h - top, pose).toBe(plain.f.h + LID);
    }
  });
  it("they keep their faces close to, like anybody", () => {
    expect(Object.keys(wet.frames).filter((n) => n.includes("_wet_")).every(keepsItsFace)).toBe(true);
  });
  it("a dry night carries none of it", () => {
    expect(dry.tall).toBe(dry.size);
    expect(Object.keys(dry.frames).some((n) => n.includes("_wet_") || n.startsWith("drop_"))).toBe(false);
    expect(wet.tall).toBeLessThanOrEqual(wet.size * 1.5);
    expect(wet.data.length).toBe(wet.size * wet.tall * 4);
    expect(finerSheet(wet).length).toBe(wet.size * wet.tall * 4);
  });
  it("no two drawings lie on each other in the sheet", () => {
    const seen = new Uint8Array(wet.size * wet.tall);
    for (const f of Object.values(wet.frames)) {
      expect(f.y + f.h).toBeLessThanOrEqual(wet.tall);
      for (let y = 0; y < f.h; y += 1) for (let x = 0; x < f.w; x += 1) seen[(f.y + y) * wet.size + f.x + x] += 1;
    }
    expect(seen.reduce((m, v) => Math.max(m, v), 0)).toBe(1);
  });
});
