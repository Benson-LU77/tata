import { describe, expect, it } from "vitest";
import { countWords, leadOf } from "../metrics";
import { planCity } from "../plan";
import { clockAt, creaturesFor, poseAt, roadFrom } from "../residents";

const page = (date: string, words = 50) => ({ file: `${date} Today.md`, date, words, mtime: Date.parse(date) });

describe("a page's own hour is not writing", () => {
  it("counts nothing on a page that only carries its stamp", () => {
    expect(countWords("###### 16:22\n")).toBe(0);
    expect(countWords("###### 16:22\n今天搬家")).toBe(4);
  });
  it("still counts an hour somebody wrote", () => {
    expect(countWords("###### 16:22\n10:30 meeting")).toBe(3);
    expect(countWords("## 9:05 出門")).toBe(4);
  });
});

describe("the line a page is known by", () => {
  it("is the first thing written, without its markdown", () => {
    expect(leadOf("###### 22:10\n\n## 去河邊\n風很大。")).toBe("去河邊");
    expect(leadOf("###### 22:10\n- [ ] 買**牛奶**")).toBe("買牛奶");
    expect(leadOf("---\ntags: a\n---\n見 [[阿明|他]] 一面")).toBe("見 他 一面");
    expect(leadOf("> [!note] 標籤\n內文")).toBe("內文");
  });
  it("is empty when nothing was", () => {
    expect(leadOf("###### 22:10\n\n---\n")).toBe("");
  });
});

describe("the first evening", () => {
  it("has ground, a plot for tonight, and you beside it", () => {
    const plan = planCity([], 0, undefined, "2026-12-27");
    expect(plan.blocks.map((b) => b.month)).toEqual(["2026-12"]);
    expect(plan.tonight).toBeDefined();
    const cast = creaturesFor(plan, 0);
    expect(cast.map((c) => c.key)).toEqual(["you:0"]);
    expect(poseAt(cast[0], plan, 5)).toEqual(poseAt(cast[0], plan, 500));
  });
  it("puts the first building exactly on that plot, with the camera unmoved", () => {
    const before = planCity([], 0, undefined, "2026-12-27");
    const after = planCity([page("2026-12-27")], 0, undefined, "2026-12-27");
    expect({ x: after.lots[0].x, z: after.lots[0].z }).toEqual(before.tonight);
    expect(after.bounds).toEqual(before.bounds);
    expect(after.tonight).toBeUndefined();
  });
  it("stays empty for whoever does not ask for a tonight", () => {
    expect(planCity([], 0).blocks).toEqual([]);
    expect(creaturesFor(planCity([], 0), 0)).toEqual([]);
  });
  it("sets you walking from the second page on", () => {
    const plan = planCity([page("2026-12-25"), page("2026-12-26")], 0, undefined, "2026-12-27");
    expect(creaturesFor(plan, 2).find((c) => c.kind === "you")?.stand).toBeUndefined();
  });
  // every weekday and week of a month, so no first page has its own bug
  const days = Array.from({ length: 31 }, (_, i) => `2026-08-${String(i + 1).padStart(2, "0")}`);
  it.each(days)("walks you out to the road and into your round, first page on %s", (day) => {
    const plan = planCity([page(day)], 0, undefined, day);
    const you = creaturesFor(plan, 1).find((c) => c.kind === "you")!;
    const from = you.stand!;
    const to = roadFrom(plan, you.block, from);
    // along the plots, and never through what you built
    expect(Math.min(Math.abs(to.x - from.x), Math.abs(to.z - from.z))).toBeLessThan(1e-9);
    const lot = plan.lots[0];
    for (let k = 0; k <= 1; k += 0.02) {
      const x = from.x + (to.x - from.x) * k;
      const z = from.z + (to.z - from.z) * k;
      expect(Math.max(Math.abs(x - lot.x), Math.abs(z - lot.z))).toBeGreaterThan(lot.half);
    }
    // and the round takes over on that very spot, already walking
    const walker = { ...you, stand: undefined };
    for (const t of [3, 77.7]) {
      const s = clockAt(walker, plan, t, to);
      const p = poseAt(walker, plan, t + s);
      expect(Math.hypot(p.x - to.x, p.z - to.z)).toBeLessThan(0.02);
      expect(p.moving).toBe(true);
    }
  });
});
