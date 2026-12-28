import { useEffect } from "react";

/* The sheets that rise from the foot of a phone wear a pull bar, so pulling
   has to work: the heading follows the finger down, and past a short way, or
   thrown, it leaves by its own close button. Wider screens have side panels
   and no bar; there this does nothing. */

const HEAD = ".panel-heading:not(.dex-sub), .archive-head";
const SHEET = ".settings-panel, .archive-stand";

/** a pull this long, or this quick (px, px per ms), puts the sheet away */
export function letGo(dy: number, ms: number): boolean {
  return dy > 72 || (dy > 24 && dy / Math.max(1, ms) > 0.5);
}

export function useSheetPull() {
  useEffect(() => {
    let held: { sheet: HTMLElement; out: HTMLElement | null; id: number; y: number; at: number } | null = null;
    const down = (e: PointerEvent) => {
      if (held || !e.isPrimary || !window.matchMedia("(max-width: 900px)").matches) return;
      const el = e.target instanceof Element ? e.target : null;
      const head = el?.closest(HEAD);
      const sheet = head?.closest<HTMLElement>(SHEET);
      if (!head || !sheet || el?.closest("button, input")) return;
      held = { sheet, out: head.querySelector<HTMLElement>(":scope > button:last-of-type"), id: e.pointerId, y: e.clientY, at: e.timeStamp };
    };
    const move = (e: PointerEvent) => {
      if (!held || e.pointerId !== held.id) return;
      const dy = Math.max(0, Math.round((e.clientY - held.y) / 2) * 2);
      held.sheet.style.transition = "none";
      held.sheet.style.transform = `translateY(${dy}px)`;
    };
    const end = (e: PointerEvent) => {
      if (!held || e.pointerId !== held.id) return;
      const { sheet, out, y, at } = held;
      held = null;
      if (e.type === "pointerup" && letGo(e.clientY - y, e.timeStamp - at)) out?.click();
      // by the next frame the sheet knows whether it stays; it slides on from
      // where the finger left it
      requestAnimationFrame(() => {
        sheet.style.transition = "";
        sheet.style.transform = "";
      });
    };
    // on the way down: the notebook's layer keeps its own touches to itself
    document.addEventListener("pointerdown", down, true);
    document.addEventListener("pointermove", move, true);
    document.addEventListener("pointerup", end, true);
    document.addEventListener("pointercancel", end, true);
    return () => {
      document.removeEventListener("pointerdown", down, true);
      document.removeEventListener("pointermove", move, true);
      document.removeEventListener("pointerup", end, true);
      document.removeEventListener("pointercancel", end, true);
    };
  }, []);
}
