/** the big things of the later shelf keep to their own timetables */

import { describe, expect, it } from "vitest";
import { STRINGS } from "../../i18n";
import { iconOf } from "../../game/icons";
import { CATALOG, demoGameState } from "../../game/shop";
import { buildAtlas } from "../sprites/atlas";
import { composeCitizens } from "../npc";
import { composeYou, DEFAULT_LOOK } from "../sprites/compose";
import { SPRITES } from "../sprites/data";
import {
  BURSTS, BURST_STEPS, CINEMA_FRAMES, SHOW_SECONDS, burstName, cinemaFrame, cinemaSeen, fireworkAt, tramAt, tramSeen,
} from "../sprites/landmarks";

const times = (to: number, by: number) => Array.from({ length: Math.ceil(to / by) }, (_, i) => i * by);

describe("the later shelf", () => {
  it("fits the atlas with the whole cast", () => {
    expect(() => buildAtlas({ ...composeYou(DEFAULT_LOOK), ...composeCitizens() })).not.toThrow();
  });

  it("has a name, a sentence and a picture for each, in both languages", () => {
    for (const id of ["cinema", "tram", "fireworks"]) {
      const item = CATALOG.find((i) => i.id === id)!;
      expect(STRINGS.en[`shop.${id}.name`]).toBe(item.name);
      expect(STRINGS.en[`shop.${id}.line`]).toBe(item.line);
      expect(STRINGS.zh[`shop.${id}.name`]).toBeTruthy();
      expect(STRINGS.zh[`shop.${id}.line`]).toBeTruthy();
      expect(new Set(iconOf(id)!.map((r) => r.length)).size, id).toBe(1);
      expect(demoGameState(0).owned).toContain(id);
    }
  });

  it("the cinema shows every frame it has, and no other", () => {
    const seen = new Set(times(64, 0.05).map(cinemaFrame));
    expect([...seen].sort((a, b) => a - b)).toEqual(CINEMA_FRAMES.map((_, i) => i));
  });

  it("the cinema has a drawing for every way the camera can stand, film and all", () => {
    for (let i = -9; i <= 9; i += 1) {
      for (const t of times(32, 1)) {
        const { name } = cinemaSeen((i * Math.PI) / 4, t);
        expect(SPRITES[name], name).toBeDefined();
        expect(SPRITES[name].join("")).not.toMatch(/[pxo]/);
      }
    }
    expect(cinemaSeen(Math.PI / 4, 0)).toMatchObject({ name: "cinema_right_0", mirror: 0 });
    expect(cinemaSeen(-Math.PI / 4, 0)).toMatchObject({ name: "cinema_left_0", mirror: 1 });
  });

  it("the tram goes from end to end without ever jumping", () => {
    const at = times(100, 0.05).map(tramAt);
    expect(Math.min(...at)).toBeCloseTo(-1, 2);
    expect(Math.max(...at)).toBeCloseTo(1, 2);
    for (let i = 1; i < at.length; i += 1) expect(Math.abs(at[i] - at[i - 1])).toBeLessThan(0.01);
  });

  it("the tram has a drawing for every way the camera can stand", () => {
    for (let i = -9; i <= 9; i += 1) expect(SPRITES[tramSeen((i * Math.PI) / 4).name]).toBeDefined();
    expect(tramSeen(Math.PI / 4)).toMatchObject({ name: "tram_turn", mirror: 0 });
    expect(tramSeen(-Math.PI / 4)).toMatchObject({ name: "tram_turn", mirror: 1 });
  });

  it("a show starts, plays every kind, and leaves the sky dark again", () => {
    const kinds = new Set<number>();
    let lit = 0;
    for (const t of times(1000, 0.1)) {
      for (let l = 0; l < 3; l += 1) {
        const s = fireworkAt(l, 3, t);
        if (!s) continue;
        lit += 1;
        if (s.step >= 0) {
          kinds.add(s.kind);
          expect(s.step).toBeLessThan(BURST_STEPS);
          expect(SPRITES[burstName(s.kind, s.step)]).toBeDefined();
        }
      }
    }
    expect(kinds.size).toBe(BURSTS.length);
    expect(lit).toBeGreaterThan(0);
    for (let l = 0; l < 3; l += 1) {
      expect(fireworkAt(l, 3, 1)).toBeNull();
      expect(fireworkAt(l, 3, 14 + SHOW_SECONDS + 1)).toBeNull();
    }
  });
});
