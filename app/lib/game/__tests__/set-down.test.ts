import { describe, expect, it } from "vitest";
import { setDown, settled } from "../shop";

const day = (col: number) => ({ month: "2026-12", col, row: 2 });

describe("two things, one day", () => {
  it("sends what you had put away back to a place of its own", () => {
    const after = setDown({ ferris: day(1), bench: day(4) }, "windmill", day(1));
    expect(settled(after, ["ferris"])).toEqual({ bench: day(4), windmill: day(1) });
    // and still nowhere else once it is out again
    expect(settled(after, [])).toEqual({ bench: day(4), windmill: day(1) });
  });
  it("never leaves a shorter record, which a merge would throw away", () => {
    const before = { ferris: day(1), windmill: day(3) };
    expect(Object.keys(setDown(before, "windmill", day(1)))).toHaveLength(2);
  });
  it("sorts out a day that two devices both filled: what is on show stays", () => {
    const both = { ferris: day(1), windmill: day(1) };
    expect(settled(both, [])).toEqual({ windmill: day(1) });
    expect(settled(both, ["windmill"])).toEqual({ ferris: day(1) });
  });
});
