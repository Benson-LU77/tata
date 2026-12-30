import { describe, expect, it } from "vitest";
import { counted, makeT, STRINGS } from "../i18n";

const COUNTED = ["notes.floor.post", "archive.pages", "archive.words", "id.pages", "id.nights", "hud.nights"];

describe("a number and what it counts", () => {
  it("is one page, and two pages", () => {
    const t = makeT("en");
    expect(counted(t, 1, "archive.pages")).toBe("1 page");
    expect(counted(t, 2, "archive.pages")).toBe("2 pages");
    expect(counted(t, 0, "hud.nights")).toBe("0 nights");
    expect(counted(t, 1, "notes.floor.post")).toBe("1 word to the next floor");
  });

  it("has its word for one in both languages, and Chinese does not change", () => {
    for (const key of COUNTED) {
      expect(STRINGS.en[`${key}.one`], key).not.toMatch(/words|pages|nights/);
      expect(STRINGS.zh[`${key}.one`], key).toBe(STRINGS.zh[key]);
    }
  });
});
