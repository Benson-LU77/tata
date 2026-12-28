/**
 * "Fill a past empty day" was asked of today's own pages, which can never be
 * past: it came up about one night in four and could not be ticked on any.
 */

import { describe, expect, it } from "vitest";
import { orderBonus, workOrders } from "../watts";

const stamp = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** the first evening of 2026 whose board has the order on it */
const evening = (() => {
  for (let i = 40; i < 365; i += 1) {
    const d = new Date(2026, 0, 1 + i, 21);
    if (workOrders([], stamp(d)).some((o) => o.id === "backfill")) return d;
  }
  throw new Error("never on the board");
})();
const today = stamp(evening);
const back = (n: number) => stamp(new Date(evening.getFullYear(), evening.getMonth(), evening.getDate() - n));

const filled = (day: string, at = evening) => ({ file: `${day}.md`, date: day, words: 50, mtime: at.getTime() });
const ticked = (...pages: { file: string; date: string; words: number; mtime: number }[]) =>
  workOrders(pages, today).find((o) => o.id === "backfill")!.done;

describe("the order to fill a past empty day", () => {
  it("is done the evening a day three back or more is filled in", () => {
    expect(ticked(filled(back(3)))).toBe(true);
    expect(ticked(filled(back(30)))).toBe(true);
  });

  it("is not done by a nearer day", () => {
    expect(ticked(filled(back(1)))).toBe(false);
    expect(ticked(filled(back(2)))).toBe(false);
  });

  it("is not done by one filled in on another evening", () => {
    expect(ticked(filled(back(9), new Date(evening.getTime() - 2 * 86400000)))).toBe(false);
  });

  it("is not done by an old page that was only touched today", () => {
    expect(ticked({ ...filled(back(9)), file: `${back(9)} Today.md` })).toBe(false);
  });

  it("pays, even on an evening with no page of its own", () => {
    const page = filled(back(9));
    // the very same page, only not one that was filled in later
    expect(orderBonus([page]) - orderBonus([{ ...page, file: `${back(9)} Today.md` }])).toBe(12);
  });
});
