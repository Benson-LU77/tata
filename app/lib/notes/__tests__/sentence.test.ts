import { describe, expect, it } from "vitest";
import { sentenceAt } from "../sentence";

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
