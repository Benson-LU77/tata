import { describe, expect, it } from "vitest";
import { composeYou, DEFAULT_LOOK } from "../../city/sprites/compose";
import { ALL_INK, inkAt } from "../../city/sprites/ink";
import { PET_WEARS } from "../../city/sprites/pet";
import { NUDGE_DAYS, NUDGE_LINES } from "../nudge";
import { NUDGE_TALL, nudgeScene } from "../nudge-art";

const you = composeYou(DEFAULT_LOOK).you_S_i;
const pics = [...NUDGE_LINES, ...Object.values(NUDGE_DAYS)].map((l) => l.pic);

describe("the picture beside a reminder", () => {
  it("is a different one for every line", () => {
    expect(new Set(pics).size).toBe(pics.length);
  });

  it("fits the square the phone crops it to, whatever the cat has on", () => {
    for (const pic of pics)
      for (const wear of PET_WEARS)
        for (const close of [0, 1, 2, 3] as const) {
          const { dot, layers } = nudgeScene(pic, { wear, close, you });
          for (const { rows, x, y, pal } of layers) {
            expect((x + rows[0].length) * dot, pic).toBeLessThanOrEqual(NUDGE_TALL);
            expect((y + rows.length) * dot, pic).toBeLessThanOrEqual(NUDGE_TALL);
            for (const r of rows) {
              expect(r.length, pic).toBe(rows[0].length);
              for (const ch of r) if (ch !== ".") expect((pal ?? ALL_INK)[inkAt(ch)], `${pic} ${ch}`).toBeDefined();
            }
          }
        }
  });
});
