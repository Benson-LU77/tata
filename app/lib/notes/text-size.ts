import { useSyncExternalStore } from "react";

/** How large the writing is set. Chosen in the settings, worn by the page. */
export type TextSize = "s" | "m" | "l";

const KEY = "yeyufm.notesize";
const heard = new Set<() => void>();
/** what was picked this visit: it holds even where nothing can be stored */
let picked: TextSize | null = null;

/** Under a finger the small size is drawn as large as the middle one (iOS
 *  zooms into anything smaller), so it is not offered there. */
const byFinger = () => window.matchMedia?.("(pointer: coarse)").matches ?? false;
export const textSizes = (): TextSize[] => (byFinger() ? ["m", "l"] : ["s", "m", "l"]);

function read(): TextSize {
  let saved: string | null = picked;
  try {
    saved ??= window.localStorage.getItem(KEY);
  } catch {}
  return textSizes().find((s) => s === saved) ?? "m";
}

export function setTextSize(next: TextSize) {
  picked = next;
  try {
    window.localStorage.setItem(KEY, next);
  } catch {}
  heard.forEach((fn) => fn());
}

const subscribe = (fn: () => void) => {
  heard.add(fn);
  return () => void heard.delete(fn);
};

export const useTextSize = () => useSyncExternalStore(subscribe, read, () => "m" as const);
