import { describe, expect, it } from "vitest";
import { snippetOf } from "../metrics";
import { fillPuddles, T_GRASS, T_WATER } from "../terrain";

describe("the line a search found", () => {
  it("shows the line with the word, bare of markdown, not the time stamp", () => {
    expect(snippetOf("###### 22:10\n今天很累。\n- 去**河邊**走了一圈", "河邊")).toBe("去河邊走了一圈");
  });
  it("keeps a late word in view and ignores case", () => {
    const s = snippetOf("a long way into the sentence before we reach the River at last", "river");
    expect(s.startsWith("…")).toBe(true);
    expect(s.toLowerCase().indexOf("river")).toBeLessThan(12);
  });
  it("never cuts an emoji in half, and says nothing when nothing is there", () => {
    expect(snippetOf("🌧️🌧️🌧️🌧️🌧️🌧️🌧️🌧️🌧️ 河邊", "河邊")).not.toMatch(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])/);
    expect(snippetOf("今天很累", "河邊")).toBe("");
  });
});

describe("water with no way out", () => {
  it("fills a closed pool and leaves the open sea", () => {
    const map = ["WWWWW", "WGGGG", "WGWWG", "WGGGG"].join("");
    const data = Uint8Array.from(map, (c) => (c === "W" ? T_WATER : T_GRASS));
    fillPuddles(data, 5, 4);
    expect(data[12]).toBe(T_GRASS);
    expect(data[13]).toBe(T_GRASS);
    expect([data[0], data[4], data[15]]).toEqual([T_WATER, T_WATER, T_WATER]);
  });
  it("fills a slit too narrow to be a strait, and keeps a wide one", () => {
    const rows = ["WWWWWWWWWWW", "WWWWWWWWWWW", "WWWWWWWWWWW", "GWGGGWWWWGG", "GWGGGWWWWGG", "GWGGGWWWWGG", "GGGGGGGGGGG"];
    const data = Uint8Array.from(rows.join(""), (c) => (c === "W" ? T_WATER : T_GRASS));
    fillPuddles(data, 11, 7, 1);
    const at = (x: number, z: number) => data[z * 11 + x];
    expect(at(1, 4)).toBe(T_GRASS);
    expect([at(5, 4), at(6, 4), at(8, 5), at(0, 0)]).toEqual([T_WATER, T_WATER, T_WATER, T_WATER]);
  });
});
