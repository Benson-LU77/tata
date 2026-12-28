/** The flash: when the cat speaks up about it, and what it says. */
import { describe, expect, it } from "vitest";
import { STRINGS } from "../../i18n";
import { dimness, flashSays, FLASH_LINES, type FlashNow } from "../flash";

const now: FlashNow = { front: false, lamp: true, lit: false, firing: false, dark: false, note: null };

describe("what the cat says about the flash", () => {
  it("leaves the usual line alone when there is nothing to teach", () => {
    expect(flashSays(now)).toBe(null);
  });

  it("points the lamp out the first time, and says when it was put out", () => {
    expect(flashSays({ ...now, note: "first" })).toBe("cam.flash.first");
    expect(flashSays({ ...now, note: "off", dark: true })).toBe("cam.flash.off");
  });

  it("points to it in the dark, until it is lit", () => {
    expect(flashSays({ ...now, dark: true })).toBe("cam.flash.dark");
    expect(flashSays({ ...now, dark: true, lit: true })).toBe("cam.flash.on");
  });

  it("tells the two lenses apart: one has a lamp, the other the screen", () => {
    expect(flashSays({ ...now, lit: true })).toBe("cam.flash.on");
    expect(flashSays({ ...now, lit: true, front: true, lamp: false })).toBe("cam.flash.on.front");
    expect(flashSays({ ...now, lit: true, firing: true })).toBe("cam.flash.hold");
    expect(flashSays({ ...now, lit: true, firing: true, front: true })).toBe("cam.flash.hold.front");
  });

  it("never sends anyone to a lamp that is not there", () => {
    for (const dark of [false, true])
      for (const lit of [false, true])
        for (const note of [null, "first"] as const) expect(flashSays({ ...now, lamp: false, dark, lit, note })).toBe(null);
  });

  it("has every line in both languages", () => {
    for (const key of FLASH_LINES) {
      expect(STRINGS.en[key], key).toBeTruthy();
      expect(STRINGS.zh[key], key).toBeTruthy();
      expect(STRINGS.zh[key]).not.toBe(STRINGS.en[key]);
    }
  });
});

describe("telling that it is dark", () => {
  const run = (from: boolean, lights: [number, number][]) =>
    lights.reduce((d, [light, at]) => dimness(d, light, at), { dark: from, since: null as number | null });

  it("waits a moment, so that a hand over the lens is not the night", () => {
    expect(run(false, [[10, 0], [10, 500]]).dark).toBe(false);
    expect(run(false, [[10, 0], [10, 500], [120, 600], [10, 700], [10, 1200]]).dark).toBe(false);
    expect(run(false, [[10, 0], [10, 1000]]).dark).toBe(true);
  });

  it("does not waver at the edge", () => {
    expect(run(true, [[55, 0], [55, 5000]]).dark).toBe(true);
    expect(run(false, [[55, 0], [55, 5000]]).dark).toBe(false);
    expect(run(true, [[120, 0], [120, 1000]]).dark).toBe(false);
  });
});
