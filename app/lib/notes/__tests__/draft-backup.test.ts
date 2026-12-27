/**
 * The journal has to keep up with a hand that does not stop.
 *
 * Every keystroke used to restart the draft's countdown, so somebody typing
 * without a pause had nothing written down until they paused — and an app
 * killed mid-sentence took the whole run with it.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Draft } from "../../drafts";

const kept = new Map<string, Draft>();

vi.mock("../../drafts", () => ({
  drafts: {
    get: async (file: string) => kept.get(file),
    put: async (d: Draft) => {
      kept.set(d.file, { ...d });
      return true;
    },
    remove: async (file: string) => {
      kept.delete(file);
    },
    all: async () => [...kept.values()],
  },
  metaCache: { put: async () => undefined, all: async () => [] },
}));

import { createDocStore, todayName } from "../doc-store";

/** a vault whose writes take as long as the test says */
function vault(delay = 0) {
  const files = new Map<string, { content: string; mtime: number }>();
  let clock = 1;
  return {
    files,
    async readDoc(name: string) {
      const f = files.get(name);
      if (!f) throw new Error("HTTP 404");
      return { ...f };
    },
    async writeGuarded(name: string, content: string) {
      if (delay) await new Promise((r) => setTimeout(r, delay));
      const mtime = (clock += 1);
      files.set(name, { content, mtime });
      return { ok: true as const, mtime };
    },
  };
}

/** type one letter every `gap` ms, never pausing longer */
async function typeOn(store: ReturnType<typeof createDocStore>, letters: number, gap: number) {
  for (let i = 0; i < letters; i += 1) {
    store.edit(store.getSnapshot().content + "字");
    await vi.advanceTimersByTimeAsync(gap);
  }
}

beforeEach(() => {
  kept.clear();
  vi.useFakeTimers();
  vi.stubGlobal("window", globalThis);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("draft backup", () => {
  it("keeps up while the typing never pauses", async () => {
    const store = createDocStore();
    await store.openToday();
    await typeOn(store, 60, 100); // six seconds, a letter every tenth
    const typed = store.getSnapshot().content;
    const safe = kept.get(todayName())?.content ?? "";
    expect(typed.startsWith(safe)).toBe(true);
    expect(typed.length - safe.length).toBeLessThanOrEqual(5);
  });

  it("keeps what is typed while a save is still being written", async () => {
    const store = createDocStore();
    const v = vault(300);
    store.setClient(v as never);
    await store.openToday();
    store.edit("一開始的字");
    const writing = store.flush();
    await vi.advanceTimersByTimeAsync(100);
    store.edit("一開始的字，存檔時又打的字");
    await vi.advanceTimersByTimeAsync(250);
    await writing;
    await vi.advanceTimersByTimeAsync(500);
    expect(v.files.get(todayName())?.content).toBe("一開始的字");
    const safe = kept.get(todayName());
    expect(safe?.content).toBe("一開始的字，存檔時又打的字");
    // based on the page as it now stands, or reopening would add it twice
    expect(safe?.baseMtime).toBe(v.files.get(todayName())?.mtime);
  });

  it("leaves no draft behind once everything is saved", async () => {
    const store = createDocStore();
    const v = vault();
    store.setClient(v as never);
    await store.openToday();
    await typeOn(store, 10, 100);
    await vi.advanceTimersByTimeAsync(6000);
    expect(v.files.get(todayName())?.content).toBe(store.getSnapshot().content);
    expect(kept.size).toBe(0);
  });

  it("does not drop one page's draft when another page is typed in", async () => {
    const store = createDocStore();
    await store.openToday();
    store.edit("今天的字");
    store.newPage();
    store.edit("另一頁的字");
    await vi.advanceTimersByTimeAsync(500);
    expect([...kept.values()].map((d) => d.content).sort()).toEqual(["今天的字", "另一頁的字"].sort());
  });
});
