/**
 * What may and may not happen to a photo. The rule is the pages' own:
 * a photo we could not read is not a free spot.
 */
import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { PhotoBox } from "../../lib/bridge/types";
import { usePagePhoto } from "../page-photo";

vi.mock("../../lib/notes/photo", async (real) => ({
  ...(await real<typeof import("../../lib/notes/photo")>()),
  // jsdom draws nothing: the picture itself is checked in a real browser
  keepsake: async (b: Blob) => {
    if (b.type === "bad") throw new Error("not a picture");
    return b;
  },
  pixelated: async () => "data:dots",
}));

const PAGE = "2026-12-27 Today.md";
const NAME = "photos/2026-12-27 Today.jpg";
const files = new Map<string, Blob>();
let box: PhotoBox;
beforeEach(() => {
  files.clear();
  box = {
    list: async () => [...files.keys()],
    read: async (n) => files.get(n) ?? null,
    write: async (n, b) => void files.set(n, b),
    remove: async (n) => void files.delete(n),
  };
});
const pic = (text = "one") => new Blob([text], { type: "image/jpeg" });

describe("the page's photo", () => {
  it("goes on, is replaced, and comes off", async () => {
    const { result } = renderHook(() => usePagePhoto(box, PAGE));
    expect(result.current.free).toBe(false); // nobody has looked yet
    await waitFor(() => expect(result.current.free).toBe(true));
    await act(() => result.current.put(PAGE, pic()));
    expect(result.current.here?.is).toBe("there");
    expect(result.current.free).toBe(false);
    await act(() => result.current.put(PAGE, pic("another")));
    expect(files.size).toBe(1);
    expect(files.get(NAME)?.size).toBe(7);
    await act(() => result.current.takeOff(PAGE));
    expect(files.size).toBe(0);
    expect(result.current.free).toBe(true);
  });

  it("offers no free spot where it could not look", async () => {
    box.read = async () => {
      throw new Error("still coming down from iCloud");
    };
    const { result } = renderHook(() => usePagePhoto(box, PAGE));
    await waitFor(() => expect(result.current.here?.is).toBe("unread"));
    expect(result.current.free).toBe(false);
  });

  it("one a page: the day's second page has room for its own, named or not", async () => {
    vi.useFakeTimers({ now: new Date(2026, 11, 27, 21), toFake: ["Date"] });
    files.set(NAME, pic());
    files.set("photos/2026-12-27.jpg", pic()); // nor is a nameless page the day itself
    const fresh = renderHook(() => usePagePhoto(box, null));
    await waitFor(() => expect(fresh.result.current.free).toBe(true));
    const second = "2026-12-27 22.10.md";
    const { result } = renderHook(() => usePagePhoto(box, second));
    await waitFor(() => expect(result.current.free).toBe(true));
    await act(() => result.current.put(second, pic("another")));
    expect(result.current.here?.is).toBe("there");
    expect(files.get(NAME)?.size).toBe(3); // the first page keeps the one it had
    expect(files.get("photos/2026-12-27 22.10.jpg")?.size).toBe(7);
    vi.useRealTimers();
  });

  it("keeps the old photo when the new one will not open", async () => {
    files.set(NAME, pic());
    const { result } = renderHook(() => usePagePhoto(box, PAGE));
    await waitFor(() => expect(result.current.here?.is).toBe("there"));
    await act(() => result.current.put(PAGE, new Blob(["x"], { type: "bad" })));
    expect(result.current.trouble).toBe("photo.bad.open");
    expect(files.get(NAME)?.size).toBe(3);
  });

  it("says so when a photo did not land", async () => {
    box.write = async () => {};
    const { result } = renderHook(() => usePagePhoto(box, PAGE));
    await waitFor(() => expect(result.current.free).toBe(true));
    await act(() => result.current.put(PAGE, pic()));
    expect(result.current.trouble).toBe("photo.bad.save");
    await waitFor(() => expect(result.current.here?.is).toBe("none"));
  });

  it("a photo that lands after the page was turned does not show on the next one", async () => {
    let land = () => {};
    const write = box.write;
    box.write = async (n, b) => {
      await new Promise<void>((r) => (land = r));
      await write(n, b);
    };
    const { result, rerender } = renderHook(({ page }) => usePagePhoto(box, page), {
      initialProps: { page: PAGE },
    });
    await waitFor(() => expect(result.current.free).toBe(true));
    let put!: Promise<boolean>;
    act(() => void (put = result.current.put(PAGE, pic())));
    rerender({ page: "2026-12-20 Today.md" });
    await waitFor(() => expect(result.current.here?.is).toBe("none"));
    await act(async () => {
      land();
      await put;
    });
    expect(result.current.here).toEqual({ page: "2026-12-20 Today.md", is: "none" });
    expect(files.has(NAME)).toBe(true);
  });
});
