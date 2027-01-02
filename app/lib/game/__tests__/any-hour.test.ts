/**
 * A page can be written at breakfast. What the notebook pays, what the day
 * asks for and what a neighbour asks of you all last until midnight, so
 * none of them may call the day a night.
 */

import { describe, expect, it } from "vitest";
import { STRINGS } from "../../i18n";
import { QUEST_LINES } from "../bonds-lines";
import { REPLIES } from "../replies";

const NIGHT = /tonight|今晚/i;

describe("words that hold at any hour", () => {
  it("the notebook, the day's orders and the depot say today", () => {
    for (const lang of ["en", "zh"] as const)
      for (const key of ["notes.tonight", "order.write", "orders.aria", "depot.state.tonight"])
        expect(STRINGS[lang][key], key).not.toMatch(NIGHT);
  });

  it("so does a neighbour who asks you to write, and your yes", () => {
    for (const [id, { ask, thanks }] of Object.entries(QUEST_LINES))
      expect([ask.en, ask.zh, thanks.en, thanks.zh].join(" "), id).not.toMatch(NIGHT);
    for (const r of REPLIES.filter((r) => r.topics?.includes("quest")))
      expect(r.reply.en + r.reply.zh).not.toMatch(NIGHT);
  });
});
