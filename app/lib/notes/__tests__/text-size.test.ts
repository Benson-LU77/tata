import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const finger = (coarse: boolean) =>
  vi.stubGlobal("matchMedia", (q: string) => ({ matches: coarse && q.includes("coarse") }));

const kept = new Map<string, string>();
beforeEach(() => {
  kept.clear();
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => kept.get(k) ?? null,
    setItem: (k: string, v: string) => void kept.set(k, v),
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

describe("the size of the writing", () => {
  it("offers a phone only the sizes that differ there", async () => {
    finger(true);
    kept.set("yeyufm.notesize", "s");
    const { textSizes, useTextSize } = await import("../text-size");
    expect(textSizes()).toEqual(["m", "l"]);
    expect(renderHook(() => useTextSize()).result.current).toBe("m");
  });

  it("changes an open page at once, and is kept", async () => {
    finger(false);
    const { setTextSize, textSizes, useTextSize } = await import("../text-size");
    expect(textSizes()).toEqual(["s", "m", "l"]);
    const page = renderHook(() => useTextSize());
    act(() => setTextSize("l"));
    expect(page.result.current).toBe("l");
    expect(kept.get("yeyufm.notesize")).toBe("l");
  });
});
