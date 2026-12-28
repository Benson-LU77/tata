import { describe, expect, it } from "vitest";
import { decideVaultWrite, EMPTY_STATE, type GameState } from "../shop";

const state = (over: Partial<GameState>): GameState => ({ ...EMPTY_STATE, ...over });
const written = (now: Partial<GameState>, before: Partial<GameState>) => {
  const d = decideVaultWrite(state({ updatedAt: 2, ...now }), JSON.stringify(state({ updatedAt: 1, ...before })), {
    loaded: true,
    readFailed: false,
  });
  if (d.action !== "write") throw new Error(d.why);
  return d.state;
};
const board = (text: string) => ({ text, date: "2026-12-27" });

describe("what is kept when a save meets the one before it", () => {
  it("is the last sentence pinned and the last name taken, however short", () => {
    expect(written({ billboard: board("早安。") }, { billboard: board("今天整理書架，丟掉三袋舊書。") }).billboard?.text).toBe("早安。");
    expect(written({ name: "塔" }, { name: "寫字的人" }).name).toBe("塔");
  });
  it("is never nothing over something", () => {
    expect(written({ billboard: null }, { billboard: board("早安。") }).billboard?.text).toBe("早安。");
    expect(written({ name: " " }, { name: "小塔" }).name).toBe("小塔");
  });
});
