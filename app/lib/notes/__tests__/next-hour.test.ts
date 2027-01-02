/**
 * One page a day, written in more than one sitting.
 *
 * The page carried the hour of its first words only, so what was added at
 * night stood under noon as if it had been written then. Half an hour after
 * the last words, the page opens with the new hour under them, waiting. It
 * belongs to the page once something is written there, and not before.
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

const at = (h: number, m: number, day = 1) => vi.setSystemTime(new Date(2027, 0, day, h, m));

function vault() {
  const files = new Map<string, { content: string; mtime: number }>();
  let writes = 0;
  return {
    files,
    writes: () => writes,
    async readDoc(name: string) {
      const f = files.get(name);
      if (!f) throw new Error("HTTP 404");
      return { ...f };
    },
    async writeGuarded(name: string, content: string) {
      writes += 1;
      const mtime = Date.now();
      files.set(name, { content, mtime });
      return { ok: true as const, mtime };
    },
  };
}

type Vault = ReturnType<typeof vault>;
const text = (s: ReturnType<typeof createDocStore>) => s.getSnapshot().content;

/** the book opened anew, as after a restart */
async function book(v: Vault) {
  const store = createDocStore();
  store.setClient(v);
  await store.openToday();
  return store;
}

/** a page with one line on it, written at half past twelve */
async function noon() {
  const v = vault();
  at(12, 30);
  const store = await book(v);
  store.edit(text(store) + "中午寫的。\n");
  await store.flush();
  return { v, store };
}

beforeEach(() => {
  kept.clear();
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe("coming back to a page of today", () => {
  it("finds the new hour under the last words", async () => {
    const { v } = await noon();
    at(21, 45);
    const store = await book(v);
    expect(text(store)).toBe("###### 12:30\n中午寫的。\n\n###### 21:45\n");
    store.edit(text(store) + "晚上補的。\n");
    await store.flush();
    expect(v.files.get(todayName())!.content).toBe("###### 12:30\n中午寫的。\n\n###### 21:45\n晚上補的。\n");
  });

  it("writes nothing when you only came to read", async () => {
    const { v } = await noon();
    at(21, 45);
    const store = await book(v);
    await store.flush();
    await vi.advanceTimersByTimeAsync(10_000);
    expect(store.getSnapshot().dirty).toBe(false);
    expect(v.writes()).toBe(1);
  });

  it("leaves the hour out when it was the old words you touched", async () => {
    const { v } = await noon();
    at(21, 45);
    const store = await book(v);
    store.edit(text(store).replace("寫的", "寫下的"));
    await vi.advanceTimersByTimeAsync(1000);
    expect(kept.get(todayName())!.content).toBe("###### 12:30\n中午寫下的。\n");
    await store.flush();
    expect(v.files.get(todayName())!.content).toBe("###### 12:30\n中午寫下的。\n");
    expect(store.getSnapshot().dirty).toBe(false);
  });

  it("is the same sitting within half an hour of the last words", async () => {
    const { v, store } = await noon();
    at(13, 10);
    store.edit(text(store) + "還在寫。\n");
    await store.flush();
    at(13, 39);
    expect(text(await book(v))).not.toContain("13:");
    at(13, 40);
    expect(text(await book(v))).toContain("###### 13:40");
  });

  it("does so from a tab or a building as well", async () => {
    const { v } = await noon();
    at(21, 45);
    const store = createDocStore();
    store.setClient(v);
    await store.open(todayName());
    expect(text(store)).toContain("###### 21:45");
  });

  it("does so for words that never reached the folder", async () => {
    const { v, store } = await noon();
    at(12, 50);
    store.edit(text(store) + "沒送出去。\n");
    await vi.advanceTimersByTimeAsync(1000);
    at(21, 45);
    const next = createDocStore();
    next.setClient(v);
    await next.resume();
    expect(text(next)).toBe("###### 12:30\n中午寫的。\n沒送出去。\n\n###### 21:45\n");
    await next.flush();
    expect(v.files.get(todayName())!.content).toBe("###### 12:30\n中午寫的。\n沒送出去。\n");
  });

  it("goes by the hour on the page when the folder gives no time", async () => {
    const { v } = await noon();
    v.readDoc = async (name) => ({ content: v.files.get(name)!.content, mtime: null as never });
    at(21, 45);
    expect(text(await book(v))).toContain("###### 21:45");
  });

  it("leaves another day's page, and a city that is only shown, as they are", async () => {
    const { v } = await noon();
    const file = todayName();
    at(9, 0, 2);
    const store = createDocStore();
    store.setClient(v);
    await store.open(file);
    expect(text(store)).toBe("###### 12:30\n中午寫的。\n");
    at(21, 45, 1);
    store.setLocked(true);
    await store.open(file);
    expect(text(store)).toBe("###### 12:30\n中午寫的。\n");
  });
});

describe("a page left open while the phone was away", () => {
  it("has the new hour when you look again, and only one", async () => {
    const { store } = await noon();
    at(12, 50);
    expect(store.wake()).toBe(false);
    at(18, 0);
    expect(store.wake()).toBe(true);
    at(21, 45);
    expect(store.wake()).toBe(true);
    expect(text(store)).toBe("###### 12:30\n中午寫的。\n\n###### 21:45\n");
  });

  it("starts a blank page at the hour you come back to it", async () => {
    at(9, 0);
    const store = await book(vault());
    at(12, 30);
    expect(store.wake()).toBe(true);
    expect(text(store)).toBe("###### 12:30\n");
  });

  it("never touches words still on their way", async () => {
    const { store } = await noon();
    store.edit(text(store) + "寫到一半");
    at(21, 45);
    expect(store.wake()).toBe(false);
    expect(text(store)).toBe("###### 12:30\n中午寫的。\n寫到一半");
  });
});
