/**
 * A hint is a promise: do this, and it will be here. These hold the words
 * to what the catalogues charge and what the city actually builds.
 */

import { describe, expect, it } from "vitest";
import { planCity, ARCH_BRIDGE, ARCH_CHAPEL, ARCH_LIGHTHOUSE } from "../../city/plan";
import type { NoteMetric } from "../../city/layout";
import { STRINGS } from "../../i18n";
import { COMMISSION_CATALOG } from "../commissions";
import { EARNED, fill, hintFor } from "../registry";
import { CATALOG } from "../shop";

const DAY = 86400000;
const at = (level: number) => ({ level, commissions: [], ms: 0 });
const SOLD = ["cats", "birds", "dog", "trees", "lamps", "fountain", "harbor", "viaduct", "observatory", "sister", "comet", "balloon", "windmill", "ferris", "cinema", "tram", "fireworks", "aurora", "carousel", "rocket"];

describe("registry hints", () => {
  it("answer every tile, in both languages, with no blank left in", () => {
    for (const id of [...EARNED, ...SOLD, ...COMMISSION_CATALOG.map((c) => c.id)]) {
      for (const level of [1, 99]) {
        const hint = hintFor(id, at(level));
        expect(hint, id).not.toBeNull();
        for (const lang of ["en", "zh"] as const) {
          const text = STRINGS[lang][hint!.key];
          expect(text, `${lang} ${hint!.key}`).toBeTruthy();
          expect(fill(text, hint!.vars)).not.toMatch(/[{}]/);
        }
      }
    }
  });

  it("quote the depot's own price and level", () => {
    const ferris = CATALOG.find((i) => i.id === "ferris")!;
    const shut = hintFor("ferris", at(ferris.minLevel! - 1))!;
    expect(shut.key).toBe("registry.hint.shop.locked");
    expect(shut.vars).toMatchObject({ cost: ferris.cost, need: ferris.minLevel });
    expect(hintFor("ferris", at(ferris.minLevel!))!.key).toBe("registry.hint.shop");
  });

  it("count down what is already being built", () => {
    const order = { id: "library", block: 0, placedAt: 0, completedAt: null, rewardClaimed: false };
    const on = (ms: number) => hintFor("library", { level: 5, commissions: [order], ms })!;
    expect(on(0)).toMatchObject({ key: "registry.hint.works.building", vars: { days: 3 } });
    expect(on(2.5 * DAY).vars.days).toBe(1);
  });

  it("keep the names of the shapes that writing earns", () => {
    for (const id of EARNED) expect(hintFor(id, at(1))!.named).toBe(false);
  });
});

describe("what the three earned hints promise", () => {
  const page = (file: string, mtime: number): NoteMetric => ({
    file, date: file.slice(0, 10), words: 60, mtime, links: [], tags: [],
  });
  const arch = (pages: NoteMetric[], file: string) =>
    planCity(pages, Date.UTC(2026, 7, 30)).lots.find((l) => l.file === file)?.arch;
  const noon = (d: number) => new Date(2026, 7, d, 12).getTime();

  it("seven days with nothing written, then a page: the lighthouse", () => {
    const back = "2026-08-13 Today.md"; // the 6th to the 12th stand empty
    expect(arch([page("2026-08-05 Today.md", noon(5)), page(back, noon(13))], back)).toBe(ARCH_LIGHTHOUSE);
  });

  it("an empty day three days back, filled in: the arch", () => {
    expect(arch([page("2026-08-10.md", noon(13))], "2026-08-10.md")).toBe(ARCH_BRIDGE);
  });

  it("a page between two and four: the chapel", () => {
    const f = "2026-08-10 Today.md";
    for (const [h, m] of [[2, 0], [3, 59]])
      expect(arch([page(f, new Date(2026, 7, 10, h, m).getTime())], f)).toBe(ARCH_CHAPEL);
  });
});
