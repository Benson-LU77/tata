"use client";

/** What the camera and the album page share: a whole screen measured in the
 *  notebook's dots, and buttons laid over what is drawn there. */

import { useLayoutEffect, useState, type CSSProperties, type RefObject } from "react";
import { LEAST, type Layout, type Room, type Spot } from "../lib/notes/camera-art";

export type DotRoom = Room & { u: number };

/** the largest dot this screen can be drawn in */
function dotFor(w: number, h: number): number {
  if (w >= LEAST.w * 3 && h >= 400 * 3) return 3;
  return [2, 1.5, 1].find((u) => w >= LEAST.w * u && h >= LEAST.h * u) ?? 1;
}

let ruler: CanvasRenderingContext2D | null = null;
/** the width of a line in the page's letters, in CSS pixels */
export function lineWidth(text: string): number {
  ruler ??= document.createElement("canvas").getContext("2d");
  if (!ruler) return text.length * 12;
  ruler.font = '12px "Cubic 11", "Silkscreen", monospace';
  return ruler.measureText(text).width;
}

export const calm = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? true;

export function useDotRoom(ref: RefObject<HTMLElement | null>): DotRoom | null {
  const [room, setRoom] = useState<DotRoom | null>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.focus({ preventScroll: true });
    const measure = () => {
      const css = getComputedStyle(el);
      const top = parseFloat(css.paddingTop) || 0;
      const bottom = parseFloat(css.paddingBottom) || 0;
      const { clientWidth: w, clientHeight: h } = el;
      const u = dotFor(w, h - top - bottom);
      setRoom({ u, w: Math.ceil(w / u), h: Math.ceil(h / u), top: Math.ceil(top / u), bottom: Math.ceil(bottom / u) });
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [ref]);
  return room;
}

/** where a button lies, for the drawing under it */
export const over = (room: DotRoom, l: Layout, s: Spot): CSSProperties => ({
  left: (l.ox + s.x) * room.u,
  top: (l.oy + s.y) * room.u,
  width: s.w * room.u,
  height: s.h * room.u,
});
