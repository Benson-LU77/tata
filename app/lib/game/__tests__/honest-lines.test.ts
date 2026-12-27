/**
 * A neighbour may be dry, but not wrong: a remembered talk is a treat and
 * not a loop, "third night" is said on the third, nobody mentions a dog you
 * don't have, and you are never offered an answer that isn't true tonight.
 */

import { describe, expect, it } from "vitest";
import { daysBetween, greet, lineFor, lineId, markSaid, tierOf, type Bonds, type LineCtx, type Talk } from "../bonds";
import { CALLBACK_LINES, LINES, MEMORY_LINES } from "../bonds-lines";
import { repliesFor } from "../replies";

const CTX: LineCtx = {
  kind: "person", tier: 4, hour: 22, weather: "base", firstMeet: false,
  wroteTonight: false, streak: 0, totalNotes: 5, daysSinceGreet: 1, name: "Tata",
};
const ALL = [...LINES, ...MEMORY_LINES];
/** may this line be said, with everything else about the night held still? */
const says = (start: string, over: Partial<LineCtx>) => {
  const l = ALL.find((x) => x.en.startsWith(start));
  if (!l) throw new Error(`no such line: ${start}`);
  return !l.when || l.when({ ...CTX, ...over });
};

/** a small seeded generator — the same sixty evenings every run */
const seeded = (s: number) => () => {
  s = (s + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const dateAt = (i: number) => new Date(Date.UTC(2026, 8, 1 + i)).toISOString().slice(0, 10);

describe("a remembered talk is a treat, not a loop", () => {
  it("sixty evenings with one neighbour, always answering, stay varied", () => {
    for (let seed = 1; seed <= 20; seed += 1) {
      const rand = seeded(seed);
      let bonds: Bonds = {};
      let talk: Talk = { said: {}, replies: {} };
      const heard = new Map<string, number>();
      const callbackDay = new Map<string, number>();
      let callbacks = 0;
      for (let i = 0; i < 60; i += 1) {
        const today = dateAt(i);
        const had = bonds.k;
        bonds = greet(bonds, "k", today);
        const last = talk.replies.k;
        const s = lineFor(
          {
            ...CTX, tier: tierOf(bonds.k), firstMeet: !had, profession: "baker", said: talk.said, today,
            lastReply: last && { id: last.id, topic: last.topic, daysAgo: daysBetween(last.at, today) },
          },
          rand(),
          "zh",
        );
        if (s.id) talk = markSaid(talk, s.id, today);
        if (s.callback) {
          callbacks += 1;
          const before = callbackDay.get(s.text);
          if (before !== undefined) expect(i - before).toBeGreaterThan(7);
          callbackDay.set(s.text, i);
        }
        heard.set(s.text, (heard.get(s.text) ?? 0) + 1);
        const a = s.answers![Math.floor(rand() * s.answers!.length)];
        talk = { ...talk, replies: { k: { id: lineId(a.reply.en), topic: s.topic!, at: today } } };
      }
      expect(heard.size).toBeGreaterThanOrEqual(25);
      expect(callbacks).toBeGreaterThan(0);
      expect(callbacks).toBeLessThanOrEqual(30);
    }
  });

  it("a callback already spoken this week waits its turn", () => {
    const said = Object.fromEntries(CALLBACK_LINES.map((l) => [lineId(l.en), "2026-09-08"]));
    for (let i = 0; i < 200; i += 1) {
      const s = lineFor(
        { ...CTX, said, today: "2026-09-10", lastReply: { id: "r0", topic: "night", daysAgo: 1 } },
        i / 200,
      );
      expect(s.callback).toBe(false);
    }
  });
});

describe("days are counted by the calendar", () => {
  it("does not depend on the hour, a month's end or a clock change", () => {
    expect(daysBetween("2026-12-27", "2026-12-27")).toBe(0);
    expect(daysBetween("2026-12-26", "2026-12-27")).toBe(1);
    expect(daysBetween("2026-02-27", "2026-03-02")).toBe(3);
    expect(daysBetween("2026-03-28", "2026-03-30")).toBe(2);
    expect(daysBetween("2026-12-28", "2026-12-27")).toBe(0); // a clock set back
  });
});

describe("a number is only said while it is true", () => {
  it("nights in a row", () => {
    for (const [start, n] of [["Third night", 3], ["Three nights.", 3], ["A whole week of", 7], ["Two weeks straight", 14], ["A month of lit", 30]] as const) {
      expect(says(start, { streak: n }), start).toBe(true);
      expect(says(start, { streak: n - 1 }), start).toBe(false);
      expect(says(start, { streak: n + 1 }), start).toBe(false);
    }
  });
  it("days apart", () => {
    for (const [start, from, to] of [["Been a week", 7, 9], ["Two weeks. I", 14, 14], ["A month gone", 30, 45]] as const) {
      expect(says(start, { daysSinceGreet: from }), start).toBe(true);
      expect(says(start, { daysSinceGreet: to }), start).toBe(true);
      expect(says(start, { daysSinceGreet: from - 1 }), start).toBe(false);
      expect(says(start, { daysSinceGreet: to + 1 }), start).toBe(false);
    }
  });
  it("pages", () => {
    for (const [start, from, to] of [["Fifty-some", 50, 59], ["A hundred pages, and", 100, 199], ["A year's worth", 365, 400]] as const) {
      expect(says(start, { totalNotes: from }), start).toBe(true);
      expect(says(start, { totalNotes: to }), start).toBe(true);
      expect(says(start, { totalNotes: from - 1 }), start).toBe(false);
      expect(says(start, { totalNotes: to + 1 }), start).toBe(false);
    }
  });
  it("tonight is not over at breakfast", () => {
    expect(says("Nothing tonight?", { hour: 9 })).toBe(false);
    expect(says("Nothing tonight?", { hour: 18 })).toBe(true);
    expect(says("Nothing tonight?", { hour: 22, wroteTonight: true })).toBe(false);
  });
});

describe("they only mention what is there", () => {
  it("the bench joke ends when the bench arrives", () => {
    for (const s of ["I saved you a spot on the bench", "I kept a seat warm", "Been {days} days. The bench", "{name}, sit."]) {
      expect(says(s, { daysSinceGreet: 4 }), s).toBe(true);
      expect(says(s, { daysSinceGreet: 4, bench: true }), s).toBe(false);
    }
    for (const s of ["You walk past the same bench", "You've got a favourite bench"]) {
      expect(says(s, {}), s).toBe(false);
      expect(says(s, { bench: true }), s).toBe(true);
    }
  });
  it("no dog, no news of the dog", () => {
    for (const s of ["The dog went after", "The dog still talks"]) {
      expect(says(s, {}), s).toBe(false);
      expect(says(s, { dog: true }), s).toBe(true);
    }
  });
});

describe("your own answers are true tonight", () => {
  it("wrote or not, only the honest one is offered", () => {
    const seen = { wrote: new Set<string>(), not: new Set<string>() };
    for (let i = 0; i < 300; i += 1) {
      for (const r of repliesFor("writing", 4, i / 300, [], true)) seen.wrote.add(r.reply.en);
      for (const r of repliesFor("writing", 4, i / 300, [], false)) seen.not.add(r.reply.en);
    }
    expect(seen.wrote.has("I wrote a little.")).toBe(true);
    expect(seen.wrote.has("Not tonight.")).toBe(false);
    expect(seen.not.has("Not tonight.")).toBe(true);
    expect(seen.not.has("I wrote a little.")).toBe(false);
  });
});
