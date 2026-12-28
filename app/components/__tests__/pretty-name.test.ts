/** a day reads the same whether it was written that night or filled in later */

import { describe, expect, it } from "vitest";
import { prettyName } from "../notes";

describe("the name a page goes by", () => {
  it("is the day, for one filled in later as for one written that night", () => {
    expect(prettyName("2025-12-03.md", "zh")).toBe("12 月 3 日");
    expect(prettyName("2025-12-03.md", "zh")).toBe(prettyName("2025-12-03 Today.md", "zh"));
    expect(prettyName("2025-12-03.md", "en")).toBe(prettyName("2025-12-03 Today.md", "en"));
  });

  it("leaves a name that only starts with a date as it was given", () => {
    expect(prettyName("2025-12-03 京都.md", "zh")).toBe("2025-12-03 京都");
    expect(prettyName("隨手記.md", "zh")).toBe("隨手記");
  });
});
