import { describe, expect, it } from "vitest";
import { cameCloser, closenessOf, PET_KEY, petDays, petName, petThings } from "../cat";
import { mergeBonds, type Bonds } from "../bonds";
import { decideVaultWrite, EMPTY_STATE, type GameState } from "../shop";

const day = (n: number) => new Date(Date.UTC(2026, 11, 1 + n)).toISOString().slice(0, 10);
const span = (n: number) => Array.from({ length: n }, (_, i) => day(i));
const n = (b: Bonds) => b[PET_KEY]?.n ?? 0;

describe("the days you and your cat have had", () => {
  it("are none until you write or stroke it", () => {
    expect(petDays({}, [], day(0), false)).toEqual({});
    expect(n(petDays({}, [day(0)], day(0), false))).toBe(1);
    expect(n(petDays({}, [], day(0), true))).toBe(1);
  });
  it("go up by one a day, however much you do in it", () => {
    let b = petDays({}, [day(0)], day(0), true);
    b = petDays(b, [day(0)], day(0), true);
    expect(n(b)).toBe(1);
    expect(petDays(b, [day(0)], day(0), true)).toBe(b);
    b = petDays(b, [day(0), day(1)], day(1), false);
    b = petDays(b, [day(0), day(1)], day(1), true);
    expect(n(b)).toBe(2);
  });
  it("never go down, and a gap costs nothing", () => {
    const b = petDays({}, span(3), day(2), false);
    expect(petDays(b, span(3), day(200), false)).toBe(b);
    expect(petDays(b, [], day(200), false)).toBe(b);
    expect(n(petDays(b, [...span(3), day(200)], day(200), false))).toBe(n(b) + 1);
  });
  it("count pages written while the app was shut, but not days filled in later", () => {
    const b = petDays({}, [day(9)], day(9), false);
    expect(n(petDays(b, [day(9), day(10), day(11)], day(12), false))).toBe(3);
    expect(petDays(b, [day(1), day(2), day(9)], day(9), false)).toBe(b);
    expect(petDays(b, [day(9), day(40)], day(9), false)).toBe(b); // a page dated ahead
  });
  it("start an old hand off as used to you, and no further", () => {
    const b = petDays({}, span(300), day(300), false);
    expect(closenessOf(n(b))).toBe(1);
    expect(n(b)).toBe(5);
    expect(n(petDays({}, span(301), day(300), false))).toBe(6);
    expect(n(petDays(b, [...span(300), day(301)], day(301), false))).toBe(6);
  });
  it("come out the same whichever device is asked first", () => {
    const a = petDays({}, span(8), day(7), false);
    const b = petDays(a, span(9), day(8), true);
    expect(mergeBonds(a, b)).toEqual(mergeBonds(b, a));
    expect(n(mergeBonds(a, b))).toBe(n(b));
  });
  it("change something at 5, 15 and 30", () => {
    expect([0, 4, 5, 14, 15, 29, 30, 999].map(closenessOf)).toEqual([0, 0, 1, 1, 2, 2, 3, 3]);
  });
});

describe("the day it comes closer", () => {
  it("is told once, on the day itself", () => {
    expect([[4, 5], [14, 15], [29, 30]].map(([a, b]) => cameCloser(a, b))).toEqual([1, 2, 3]);
    expect([[5, 6], [5, 5], [30, 31], [0, 4]].map(([a, b]) => cameCloser(a, b))).toEqual([null, null, null, null]);
  });
  it("is not a save arriving, nor a count that went back", () => {
    expect(cameCloser(undefined, 32)).toBeNull();
    expect(cameCloser(32, undefined)).toBeNull();
    expect(cameCloser(16, 3)).toBeNull();
  });
  it("names the furthest when several days come in together", () => {
    expect(cameCloser(4, 16)).toBe(2);
  });
});

describe("what you call it", () => {
  it("is one tidy line that fits", () => {
    expect(petName("  麻\n糬 ")).toBe("麻 糬");
    expect(petName("   ")).toBe("");
    expect(petName("一二三四五六七八九十")).toBe("一二三四五六七八");
    expect(petName("Sir Reginald Fluffington")).toBe("Sir Reginald Flu");
    expect(petName("Mochi麻糬麻糬麻糬")).toBe("Mochi麻糬麻糬麻");
    expect(petName("🐈".repeat(9))).toBe("🐈".repeat(8));
  });
});

describe("its things in a save", () => {
  const state = (over: Partial<GameState>): GameState => ({ ...EMPTY_STATE, ...over });
  const written = (now: Partial<GameState>, before: object) => {
    const d = decideVaultWrite(state({ updatedAt: 2, ...now }), JSON.stringify({ updatedAt: 1, ...before }), { loaded: true, readFailed: false });
    if (d.action !== "write") throw new Error(d.why);
    return d.state;
  };
  it("are kept from the other device, and the last word wins", () => {
    expect(written({}, { petName: "麻糬", petWear: "bow" })).toMatchObject({ petName: "麻糬", petWear: "bow" });
    expect(written({ petName: "米" }, { petName: "麻糬" }).petName).toBe("米");
    expect(written({ petWear: "collar" }, { petWear: "bow" }).petWear).toBe("collar");
  });
  it("are simply empty in a save from before there was a cat", () => {
    const s = written({}, { name: "塔", owned: ["cats"], bonds: { "cat:0": { n: 6, met: day(0), last: day(3) } } });
    expect(s).toMatchObject({ petName: "", petWear: "", name: "塔", owned: ["cats"] });
    expect(s.bonds["cat:0"].n).toBe(6);
  });
  it("are worn only when owned, and the box is back when the house is put away", () => {
    expect(petThings({ owned: [], petWear: "bow" }).wear).toBe("collar");
    expect(petThings({ owned: ["cat.bow"], petWear: "bow" }).wear).toBe("bow");
    expect(petThings({ owned: ["cat.bow"], petWear: "wings" }).wear).toBe("collar");
    // everybody's cat has the collar: a new hand's, an old save's, one that never chose
    for (const petWear of [undefined, "", "none"]) expect(petThings({ owned: [], petWear }).wear).toBe("collar");
    expect(petThings({ owned: ["cat.house"], stashed: [] }).house).toBe(true);
    expect(petThings({ owned: ["cat.house"], stashed: ["cat.house"] }).house).toBe(false);
  });
});
