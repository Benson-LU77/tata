import { describe, expect, it } from "vitest";
import { composeCitizens } from "../../city/npc";
import { ORNAMENTS_PX, SPRITES } from "../../city/sprites/data";
import { ALL_INK, LEGAL_INK } from "../../city/sprites/ink";

/* a bad pixel in any sprite is a BLANK SCREEN at startup — never again */
describe("sprite sheet integrity", () => {
  it("has ten greys and ten ambers to draw with", () => expect(ALL_INK).toHaveLength(20));
  it("every sprite uses only legal pixels and uniform row widths", () => {
    for (const [name, rows] of Object.entries({ ...SPRITES, ...ORNAMENTS_PX, ...composeCitizens() })) {
      const width = rows[0]?.length ?? 0;
      // amber is yours: of all that stands in the city, only your house has it
      const legal = name.startsWith("cottage_") ? `${LEGAL_INK}abcdefghij` : LEGAL_INK;
      for (const row of rows) {
        expect(row.length, name).toBe(width);
        // a row at a time: one expect to a pixel took longer than the test may
        expect([...row].filter((ch) => !legal.includes(ch)), name).toEqual([]);
      }
    }
  });
});
