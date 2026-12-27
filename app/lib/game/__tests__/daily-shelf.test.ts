import { describe, expect, it } from "vitest";
import { ORNAMENTS_PX } from "../../city/sprites/data";
import { iconOf } from "../icons";
import { CATALOG, dailyOrnaments, DAILY_STOCK } from "../shop";
import { STRINGS } from "../../i18n";

const DAY = 86400000;
const noon = new Date(2027, 0, 5, 12).getTime();

describe("the daily shelf", () => {
  it("stocks three different pieces", () => {
    for (let d = 0; d < 60; d += 1) {
      const ids = dailyOrnaments(noon + d * DAY).map((i) => i.id);
      expect(new Set(ids).size).toBe(DAILY_STOCK);
    }
  });

  it("brings every piece round within ten days", () => {
    const seen = new Set<string>();
    for (let d = 0; d < 10; d += 1) dailyOrnaments(noon + d * DAY).forEach((i) => seen.add(i.id));
    expect(seen.size).toBe(CATALOG.filter((i) => i.daily).length);
  });

  it("has a drawing and a Chinese name for everything sold", () => {
    for (const item of CATALOG) {
      expect(item.daily ? ORNAMENTS_PX["orn_" + item.id] : iconOf(item.id), item.id).toBeTruthy();
      expect((STRINGS.zh as Record<string, string>)["shop." + item.id + ".name"], item.id).toBeTruthy();
    }
  });
});
