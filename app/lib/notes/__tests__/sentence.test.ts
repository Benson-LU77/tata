import { describe, expect, it } from "vitest";
import { markUnder, saidAloud, sentenceAt, sentenceUnder } from "../sentence";

/** the caret is where the bar stands */
const at = (s: string) => sentenceAt(s.replace("|", ""), s.indexOf("|"));

describe("the sentence under the caret", () => {
  it("is the one being written or just finished", () => {
    expect(at("今天很累。明天再說。|")).toBe("明天再說。");
    expect(at("今天很|累。明天再說。")).toBe("今天很累。");
    expect(at("今天很累。|明天再說。")).toBe("今天很累。");
    expect(at("|今天很累。明天再說。")).toBe("今天很累。");
    expect(at("沒有句號的一行|")).toBe("沒有句號的一行");
    expect(at("他說「走吧！」我就走了|")).toBe("我就走了");
  });
  it("does not end at a point inside a number or a name", () => {
    expect(at("Ran 3.5 km today. Felt good.|")).toBe("Felt good.");
    expect(at("Ran 3.5 |km today. Felt good.")).toBe("Ran 3.5 km today.");
  });
  it("leaves out the hour and the marks", () => {
    expect(at("###### 18:20\n- [ ] 記得**帶傘**|")).toBe("記得帶傘");
    expect(at("## 河邊的下午|")).toBe("河邊的下午");
    expect(at("> 1. 看到 [[鴨子]]|")).toBe("看到 鴨子");
  });
  it("on an empty line is the nearest one: above, else below", () => {
    expect(at("###### 18:20\n第一句。第二句。\n\n|")).toBe("第二句。");
    expect(at("###### 18:20\n|\n後面的。再後面。")).toBe("後面的。");
    expect(at("###### 18:20\n|")).toBe("");
    expect(at("|")).toBe("");
    expect(at("###### 18:20\n---\n|")).toBe("");
  });
});

describe("the sentence under a finger", () => {
  const under = (s: string) => {
    const text = s.replace("|", "");
    const r = sentenceUnder(text, s.indexOf("|"));
    return r && text.slice(r.from, r.to);
  };
  it("is the one touched, without its marks or the space behind it", () => {
    expect(under("###### 18:20\n今天很累。明|天再說。")).toBe("明天再說。");
    expect(under("- [ ] 記|得帶傘")).toBe("記得帶傘");
    expect(under("Ran a |bit. Felt good.")).toBe("Ran a bit.");
  });
  it("is never one from another line", () => {
    expect(under("第一句。\n|\n第二句。")).toBe(null);
    expect(under("###### 18|:20\n第一句。")).toBe(null);
  });
  it("narrows to a word, reaches to the next one, and opens up again", () => {
    const text = "早安。今天整理書架，丟掉三袋舊書。";
    const tap = (word: string, now: ReturnType<typeof markUnder>) => markUnder(text, text.indexOf(word) + 1, now);
    const read = (r: ReturnType<typeof markUnder>) => r && text.slice(r.from, r.to);
    const whole = tap("書架", null);
    expect(read(whole)).toBe("今天整理書架，丟掉三袋舊書。");
    const word = tap("書架", whole);
    expect(read(word)).toBe("書架");
    expect(read(tap("整理", word))).toBe("整理書架");
    expect(read(tap("書架", tap("整理", word)))).toBe("書架");
    expect(read(tap("書架", word))).toBe("今天整理書架，丟掉三袋舊書。");
    expect(read(tap("早安", word))).toBe("早安。");
  });
  it("does not find a word in a stamp", () => {
    const text = "看到鴨子 ::貓::";
    const r = markUnder(text, text.indexOf("貓") + 1, markUnder(text, 1, null));
    expect(r && text.slice(r.from, r.to)).toBe("鴨子");
  });
  it("is pinned as it would be read out", () => {
    expect(saidAloud("###### 18:20\n- [x] 寄**信**\n## 看到 [[鴨子]] ::貓::")).toBe("寄信 看到 鴨子");
  });
});
