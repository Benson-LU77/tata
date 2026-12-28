/**
 * Filling in a day that was left dark.
 *
 * The seal used to look at the date in a file's name and nothing else, so an
 * empty past day opened as a page that could not be typed on — while the depot
 * was offering watts for writing it.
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

import { createDocStore, isFilling, isSealed, todayStamp } from "../doc-store";

const DARK = "2026-12-20.md";

function vault(start: Record<string, string> = {}) {
  const files = new Map(Object.entries(start).map(([k, content]) => [k, { content, mtime: 1 }]));
  return {
    files,
    async readDoc(name: string) {
      const f = files.get(name);
      if (!f) throw new Error("HTTP 404");
      return { ...f };
    },
    async writeGuarded(name: string, content: string) {
      files.set(name, { content, mtime: Date.now() });
      return { ok: true as const, mtime: Date.now() };
    },
  };
}

async function opened(file: string, box: ReturnType<typeof vault>) {
  const store = createDocStore();
  store.setClient(box);
  await store.open(file);
  return store;
}

/** can this page be typed on, as the notebook asks it */
const shut = (store: ReturnType<typeof createDocStore>, pages: string[] = []) => {
  const { file, fillingOn } = store.getSnapshot();
  return isSealed(file, todayStamp(), fillingOn, pages);
};

beforeEach(() => {
  kept.clear();
  const shelf = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => shelf.get(k) ?? null,
    setItem: (k: string, v: string) => void shelf.set(k, v),
  });
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 11, 28, 21, 0));
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("a day left dark", () => {
  it("opens as a page that can be written", async () => {
    const store = await opened(DARK, vault());
    expect(shut(store)).toBe(false);
  });

  it("stays open for the rest of the day it was filled in, saved or reopened", async () => {
    const box = vault();
    const store = await opened(DARK, box);
    store.edit("那天下雨");
    await store.flush();
    expect(box.files.get(DARK)?.content).toBe("那天下雨");
    expect(shut(store, [DARK])).toBe(false);
    // another session altogether: the app was closed in between
    expect(shut(await opened(DARK, box), [DARK])).toBe(false);
  });

  it("is sealed from the next day on", async () => {
    const box = vault();
    const store = await opened(DARK, box);
    store.edit("那天下雨");
    await store.flush();
    vi.setSystemTime(new Date(2026, 11, 29, 0, 1));
    expect(shut(store, [DARK])).toBe(true);
    expect(shut(await opened(DARK, box), [DARK])).toBe(true);
  });

  it("is still open tomorrow if it was only looked at", async () => {
    await opened(DARK, vault());
    vi.setSystemTime(new Date(2026, 11, 29, 9, 0));
    expect(shut(await opened(DARK, vault()))).toBe(false);
  });
});

describe("a day that was written", () => {
  it("stays sealed", async () => {
    expect(shut(await opened(DARK, vault({ [DARK]: "寫過了" })), [DARK])).toBe(true);
    const today = "2026-12-20 Today.md";
    expect(shut(await opened(today, vault({ [today]: "寫過了" })), [today])).toBe(true);
  });

  it("does not take a second page through its bare date", async () => {
    // [[2026-12-20]] in a page leads here though the day has its own file
    expect(shut(await opened(DARK, vault()), ["2026-12-20 Today.md"])).toBe(true);
  });

  it("stays sealed when its file has been emptied elsewhere", async () => {
    expect(shut(await opened(DARK, vault({ [DARK]: "" })), [DARK])).toBe(true);
  });
});

describe("telling the two apart on the page", () => {
  it("is filling in only on an open past day, never on today", async () => {
    const asks = (store: ReturnType<typeof createDocStore>, pages: string[] = []) => {
      const { file, fillingOn } = store.getSnapshot();
      return isFilling(file, todayStamp(), fillingOn, pages);
    };
    expect(asks(await opened(DARK, vault()))).toBe(true);
    expect(asks(await opened(DARK, vault({ [DARK]: "寫過了" })), [DARK])).toBe(false);
    expect(asks(await opened("2026-12-28.md", vault()))).toBe(false);
    expect(asks(await opened("隨手記.md", vault()))).toBe(false);
  });
});
