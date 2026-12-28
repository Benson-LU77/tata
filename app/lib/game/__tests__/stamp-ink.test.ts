import { describe, expect, it } from "vitest";
import { leadOf, snippetOf } from "../../city/metrics";
import { STAMPS, STAMP_ALIAS, stampMenu, stampRows, withoutStamps } from "../../city/sprites/stamps";
import { sentenceAt } from "../../notes/sentence";

/*
 * A stamp is read on paper, not against the night sky. The city palette runs
 * dark to light because light pixels are what carry a sprite over a black
 * background; on the notebook page that is inside out, and a stamp drawn in
 * the top steps is simply not there. Eight of fourteen stamps shipped that
 * way — this pins the fix.
 */

const PAL = ["#06070a", "#0d0f13", "#171a20", "#2a2e36", "#4a4f59", "#8b9099", "#c9ccd2", "#f2f3f5"];
const PAPER = "#f2f3f5";

/** WCAG relative luminance */
function luminance(hex: string): number {
  const ch = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
}

function contrast(a: string, b: string): number {
  const x = luminance(a);
  const y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

/** the steps a stamp may ink with: everything that clears 3:1 on the page */
const LEGIBLE = PAL.map((c) => contrast(c, PAPER) >= 3);

describe("stamps are inked for paper", () => {
  it("every stamp has a stroke that clears 3:1 against the page", () => {
    for (const [id, rows] of Object.entries(STAMPS)) {
      const steps = [...new Set(rows.join("").match(/[0-7]/g) ?? [])];
      expect(steps.length, `${id} draws nothing`).toBeGreaterThan(0);
      const strongest = Math.max(...steps.map((d) => contrast(PAL[Number(d)], PAPER)));
      expect(strongest, `${id} is invisible on paper`).toBeGreaterThanOrEqual(3);
    }
  });

  it("no stamp is drawn entirely in the steps that vanish", () => {
    // steps 5 and up sit below 3:1 — they may shade, never carry the drawing
    expect(LEGIBLE).toEqual([true, true, true, true, true, false, false, false]);
    for (const [id, rows] of Object.entries(STAMPS)) {
      const inked = (rows.join("").match(/[0-7]/g) ?? []).filter((d) => LEGIBLE[Number(d)]);
      expect(inked.length, `${id} has no legible pixels`).toBeGreaterThan(0);
    }
  });

  it("rows stay rectangular and use only legal pixels", () => {
    for (const [id, rows] of Object.entries(STAMPS)) {
      const width = rows[0]?.length ?? 0;
      for (const row of rows) {
        expect(row.length, id).toBe(width);
        for (const ch of row) expect(".01234567".includes(ch), `${id}: '${ch}'`).toBe(true);
      }
    }
  });

  it("every alias lands on a drawing", () => {
    for (const [alias, id] of Object.entries(STAMP_ALIAS)) {
      expect(STAMPS[id], `${alias} → ${id}`).toBeDefined();
      expect(stampRows(alias), alias).toBe(STAMPS[id]);
    }
  });

  it("every stamp fits a line of writing, cut close on all four sides", () => {
    for (const [id, rows] of Object.entries(STAMPS)) {
      expect(rows.length, `${id} is taller than the row`).toBeLessThanOrEqual(12);
      expect(rows[0].length, `${id} is too wide`).toBeLessThanOrEqual(14);
      const inked = (cells: string[]) => cells.some((c) => c !== ".");
      expect(inked([...rows[0]]) && inked([...rows.at(-1)!]), `${id} has an empty row`).toBe(true);
      expect(inked(rows.map((r) => r[0])) && inked(rows.map((r) => r.at(-1)!)), `${id} has an empty side`).toBe(true);
    }
  });

  it("a row of them weighs about the same: none shouts, none fades away", () => {
    const ink = PAL.map((c) => 1 - parseInt(c.slice(1, 3), 16) / parseInt(PAPER.slice(1, 3), 16));
    const weight = Object.values(STAMPS).map((rows) =>
      (rows.join("").match(/[0-7]/g) ?? []).reduce((sum, d) => sum + ink[Number(d)], 0),
    );
    expect(Math.max(...weight) / Math.min(...weight)).toBeLessThan(2.2);
  });

  it("the picker shows each stamp once, under a name that types it", () => {
    for (const lang of ["zh", "en"] as const) {
      const menu = stampMenu(lang);
      expect(menu.map((m) => m.id)).toEqual(Object.keys(STAMPS));
      for (const { insert, id } of menu) expect(stampRows(insert), insert).toBe(STAMPS[id]);
      if (lang === "zh") for (const { insert } of menu) expect(insert).toMatch(/^[\u4e00-\u9fff]{1,3}$/);
    }
  });

  it("names already written on somebody's pages still draw", () => {
    const old = "貓 狗 船 飛船 樹 鐘 小船 心 愛 星 星星 月 月亮 太陽 日 書 啞鈴 健身 筆 勾 完成";
    const oldIds = "cat dog ship tree bell boat heart star moon sun book dumbbell pen check";
    const since = "開心 難過 生氣 想睡 雲 雨傘 雪人 花 腳印 家 咖啡 珍奶 飯 蛋糕 禮物 信 電腦 音樂 相機 單車 電車 飛機";
    for (const name of `${old} ${oldIds} ${since}`.split(" ")) expect(stampRows(name), name).not.toBeNull();
  });
});

describe("where there is no room for drawings, their text does not show", () => {
  it("in the archive, on the noticeboard and in a search", () => {
    expect(withoutStamps("又遇到那隻狗 ::狗:: 了")).toBe("又遇到那隻狗 了");
    expect(withoutStamps("a::nothing::b")).toBe("a::nothing::b"); // not one of ours
    expect(leadOf("###### 21:38\n::開心:: \n今天放假 ::太陽::")).toBe("今天放假");
    expect(sentenceAt("::貓:: 樓下的貓來了。", 20)).toBe("樓下的貓來了。");
    expect(sentenceAt("::貓::", 3)).toBe("");
    expect(snippetOf("回家路上 ::珍奶::", "珍奶")).toBe("回家路上 珍奶");
  });
});
