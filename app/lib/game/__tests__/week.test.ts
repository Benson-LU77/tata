/** the week pays those who write now and then, and never takes anything back */

import { describe, expect, it } from "vitest";
import { STRINGS } from "../../i18n";
import { weekBonus, weekGoal } from "../watts";

const pages = (...dates: string[]) => dates.map((date) => ({ file: `${date}.md`, date, words: 50, mtime: 1 }));

describe("the week", () => {
  it("pays at two nights and at three, in a row or not, and no more", () => {
    // Monday 21 December 2026 to Sunday the 27th
    const week = ["21", "23", "25", "26", "27"].map((d) => `2026-12-${d}`);
    expect([0, 1, 2, 3, 4, 5].map((n) => weekBonus(pages(...week.slice(0, n))))).toEqual([0, 0, 30, 60, 60, 60]);
  });

  it("starts on Monday, and runs across the new year", () => {
    expect(weekBonus(pages("2026-12-27", "2026-12-28"))).toBe(0); // Sunday, Monday
    expect(weekBonus(pages("2026-12-31", "2027-01-01"))).toBe(30);
  });

  it("survives a date that is not one: the first render has no today yet", () => {
    expect(weekGoal(pages("2026-12-21", ""), "")).toEqual({ nights: 0, goal: 2, bonus: 30, done: false });
    expect(weekBonus(pages("", "2026-13-45", "nonsense"))).toBe(0);
  });

  it("counts nights, not pages", () => {
    expect(weekBonus(pages("2026-12-21", "2026-12-21", "2026-12-21"))).toBe(0);
  });

  it("another page never lowers it", () => {
    const all = Array.from({ length: 60 }, (_, i) => new Date(Date.UTC(2026, 10, 1 + ((i * 37) % 60))).toISOString().slice(0, 10));
    let last = 0;
    all.forEach((_, n) => {
      const now = weekBonus(pages(...all.slice(0, n + 1)));
      expect(now).toBeGreaterThanOrEqual(last);
      last = now;
    });
  });

  it("the depot's line adds up to what is paid, and has its words", () => {
    const week = ["21", "23", "25", "26"].map((d) => `2026-12-${d}`);
    const at = (n: number) => weekGoal(pages("2026-12-20", ...week.slice(0, n)), "2026-12-27");
    expect(at(0)).toEqual({ nights: 0, goal: 2, bonus: 30, done: false });
    expect(at(1)).toEqual({ nights: 1, goal: 2, bonus: 30, done: false });
    expect(at(2)).toEqual({ nights: 2, goal: 3, bonus: 30, done: false });
    expect(at(3)).toEqual({ nights: 3, goal: 3, bonus: 60, done: true });
    expect(at(4)).toMatchObject({ goal: 3, bonus: 60, done: true });
    for (const lang of ["en", "zh"] as const) for (const n of [2, 3]) expect(STRINGS[lang][`order.week.${n}`]).toBeTruthy();
  });
});
