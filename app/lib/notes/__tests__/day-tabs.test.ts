import { describe, expect, it } from "vitest";
import { dayTabs, pageNumber } from "../day-tabs";

const TODAY = "2026-12-03";
const show = (pages: string[], open: string | null, room?: number) =>
  dayTabs(pages, open, TODAY, room).map((t) => (t.current ? `[${t.label}]` : t.label)).join(" ");

const PAGES = ["2026-11-30 Today.md", "2026-12-03 Today.md", "2026-11-28.md", "2026-12-01 Tonight.md", "2026-12-02 Today.md", "Books.md", "2026-11-20 Today.md"];

describe("the tabs of the notebook", () => {
  it("go by the day a page is about, whatever order the files come in", () => {
    expect(show(PAGES, "2026-12-03 Today.md")).toBe("[3] 2 1 11/30 11/28");
    expect(show([...PAGES].reverse(), "2026-12-03 Today.md")).toBe("[3] 2 1 11/30 11/28");
  });
  it("always have today, written or not", () => {
    const past = PAGES.filter((p) => !p.startsWith(TODAY));
    expect(show(past, "2026-12-02 Today.md")).toBe("3 [2] 1 11/30 11/28");
    expect(show(past, "2026-12-03 Today.md")).toBe("[3] 2 1 11/30 11/28");
    expect(show(past, null)).toBe("[3] 2 1 11/30 11/28");
    expect(show([], null)).toBe("[3]");
  });
  it("number the second page of a day, from before its first word", () => {
    expect(show(PAGES, null)).toBe("3 [3-2] 2 1 11/30");
    expect(show(PAGES, "2026-12-03 21.40.md")).toBe("3 [3-2] 2 1 11/30");
    expect(show([...PAGES, "2026-12-03 21.40.md"], "2026-12-03 Today.md")).toBe("[3] 3-2 2 1 11/30");
  });
  it("show the open page among those a phone has room for", () => {
    expect(show(PAGES, "2026-11-28.md")).toBe("3 2 1 [11/28]");
    expect(show(PAGES, "2026-11-20 Today.md")).toBe("3 2 1 [11/20]");
    expect(show(PAGES, "Books.md")).toBe("3 2 1 [Boo]");
  });
  it("say which page of its day the open one is", () => {
    expect(pageNumber("2026-12-03 Today.md", PAGES, TODAY)).toBe(1);
    expect(pageNumber(null, PAGES, TODAY)).toBe(2);
    expect(pageNumber(null, [], TODAY)).toBe(1);
    expect(pageNumber("2026-12-02 08.15.md", PAGES, TODAY)).toBe(2);
    expect(pageNumber("Books.md", PAGES, TODAY)).toBe(null);
  });
});
