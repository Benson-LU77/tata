import { describe, expect, it } from "vitest";
import { isFullMoon } from "../../city/moon";
import { NUDGE_DAYS, NUDGE_HORIZON, NUDGE_LINES, addDays, nudgeLine, openDays, parseNudgeTime, planNudges } from "../nudge";

const today = "2026-09-08";
const pages = (...dates: string[]) =>
  dates.map((date, i) => ({ file: `${date} Today.md`, date, words: 120, mtime: i }));
const plan = (over: Partial<Parameters<typeof planNudges>[0]> = {}) =>
  planNudges({ metrics: [], now: new Date(2026, 8, 8, 18, 0), time: "21:00", close: 0, lang: "zh", ...over });
const ALL = [...NUDGE_LINES, ...Object.values(NUDGE_DAYS)];

describe("the reminder only speaks on days without a page", () => {
  it("holds two weeks and no more, however long the silence", () => {
    expect(openDays([], today)).toHaveLength(NUDGE_HORIZON);
    expect(plan().at(-1)!.date).toBe("2026-09-21");
  });
  it("says nothing more today once today is written", () => {
    expect(plan({ metrics: pages(today) })[0].date).toBe("2026-09-09");
  });
  it("skips a written day wherever it falls", () => {
    expect(openDays(pages("2026-09-11"), today)).not.toContain("2026-09-11");
  });
  it("does not take a blank page for a day written", () => {
    expect(openDays([{ file: "a.md", date: today, words: 0, mtime: 0 }], today)).toContain(today);
  });
  it("starts tomorrow when the hour has already gone by", () => {
    expect(plan({ now: new Date(2026, 8, 8, 21, 0) })[0].date).toBe("2026-09-09");
    expect(plan({ now: new Date(2026, 8, 8, 20, 59) })[0].date).toBe(today);
  });
  it("plans nothing on a time that is not one", () => {
    expect(plan({ time: "25:00" })).toEqual([]);
  });
});

describe("each day gets the line that is true of it", () => {
  it("opens last year's page, by name, on the day it was written", () => {
    const n = plan({ metrics: pages("2025-09-10") }).find((x) => x.date === "2026-09-10")!;
    expect(n.text).toBe(NUDGE_DAYS.yearAgo.zh);
    expect(n.file).toBe("2025-09-10 Today.md");
  });
  it("leaves every other day to open its own page", () => {
    expect(plan().every((n) => n.file === undefined)).toBe(true);
  });
  it("knows the last day of a month, short ones and leap ones too", () => {
    for (const d of ["2026-09-30", "2026-12-31", "2027-02-28", "2028-02-29"])
      expect(nudgeLine(d, 21, 0, false), d).toBe(NUDGE_DAYS.monthEnd);
    expect(nudgeLine("2028-02-28", 21, 0, false)).not.toBe(NUDGE_DAYS.monthEnd);
  });
  it("finds one full moon a month, on the day the almanac has it", () => {
    // 2026-09-26 16:49 UTC, 2026-10-26 04:12 UTC; the mean month may be half a day out
    const full = (month: number) =>
      Array.from({ length: 30 }, (_, i) => i + 1).filter((d) => isFullMoon(Date.UTC(2026, month, d, 13)));
    expect(full(8)).toHaveLength(1);
    expect(Math.abs(full(8)[0] - 26)).toBeLessThanOrEqual(1);
    expect(Math.abs(full(9)[0] - 26)).toBeLessThanOrEqual(1);
  });
  it("keeps the closest lines for a cat that has come close", () => {
    const said = (close: 0 | 1 | 2 | 3) =>
      new Set(Array.from({ length: 60 }, (_, i) => nudgeLine(addDays(today, i), 21, close, false)));
    for (const l of NUDGE_LINES) {
      expect(said(3).has(l), l.zh).toBe(true);
      expect(said(0).has(l), l.zh).toBe(!l.close);
    }
  });
  it("does not ask in the morning how the day was", () => {
    for (let i = 0; i < 60; i += 1) expect(nudgeLine(addDays(today, i), 8, 3, false).afternoon).toBeUndefined();
  });
});

describe("how the cat talks", () => {
  it("never scolds, never hurries, never counts", () => {
    const no = /forgot|forget|remember|streak|still haven't|missed|hurry|還沒|忘|記得|連續|中斷|快/i;
    for (const l of ALL) expect(no.test(l.en + l.zh), l.zh).toBe(false);
  });
  it("names no hour, since the hour is the writer's to set", () => {
    for (const l of ALL) expect(/tonight|evening|晚|夜/i.test(l.en + l.zh), l.zh).toBe(false);
  });
  it("fits one line beside its picture", () => {
    for (const l of ALL) expect([...l.zh].length, l.zh).toBeLessThanOrEqual(15);
  });
});

describe("a time is read only when it is a time", () => {
  it("reads", () => {
    expect(parseNudgeTime("21:00")).toEqual({ hour: 21, minute: 0 });
    expect(parseNudgeTime(" 7:05 ")).toEqual({ hour: 7, minute: 5 });
  });
  it("refuses", () => {
    for (const bad of ["24:00", "21:60", "21", "21:0", "", "九點", "-1:00", "21:00:00"])
      expect(parseNudgeTime(bad), bad).toBeNull();
  });
});
