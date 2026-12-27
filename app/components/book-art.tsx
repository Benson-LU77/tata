"use client";

/**
 * The notebook's body on a phone: cover, pages, tabs, the key that shuts it
 * and the cat on top, drawn like the camera is. The words, the tabs and the
 * key are real elements lying over it; this only follows their size.
 */

import { useEffect, useRef } from "react";
import { BOOK, bookLive, bookStill } from "../lib/notes/camera-art";
import { remembered, sheet } from "../lib/notes/photo";
import { calm } from "./dot-room";

const U = 2;

export function BookArt({ tabs, current }: { tabs: number; current: number }) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const canvas = ref.current;
    const book = canvas?.parentElement;
    // in plain memory: a phone resetting its graphics chip leaves it alone
    const c = canvas?.getContext("2d", { willReadFrequently: true });
    if (!canvas || !book || !c) return;
    const quiet = calm();
    let still: (() => HTMLCanvasElement) | null = null;
    let w = 0;
    let shown = "";
    let down = false;
    const live = () => {
      if (!still) return;
      const now = performance.now();
      const mood = { shut: !quiet && now % 4300 > 4150, wag: !quiet && now % 2600 > 1900 };
      // no headroom with the keyboard up, and none to spare on a narrow phone
      const cat = w >= 150 && !document.documentElement.classList.contains("kb-open");
      const key = `${cat},${mood.shut},${mood.wag},${down}`;
      if (key === shown) return;
      shown = key;
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.clearRect(0, 0, canvas.width, canvas.height);
      c.drawImage(still(), 0, 0);
      c.translate(BOOK.side, BOOK.top);
      bookLive(c, w, cat ? mood : null, down);
    };
    const draw = () => {
      const { offsetWidth, offsetHeight } = book;
      if (!offsetWidth || getComputedStyle(canvas).display === "none") {
        still = null;
        return;
      }
      w = Math.round(offsetWidth / U);
      const h = Math.round(offsetHeight / U);
      const all = { w: w + 2 * BOOK.side, h: h + BOOK.top + BOOK.bottom };
      const next = sheet(all.w, all.h);
      next.ctx.translate(BOOK.side, BOOK.top);
      bookStill(next.ctx, w, h, tabs, current);
      still = remembered(next);
      canvas.width = all.w;
      canvas.height = all.h;
      canvas.style.width = `${all.w * U}px`;
      canvas.style.height = `${all.h * U}px`;
      shown = "";
      live();
    };
    draw();
    const seen = new ResizeObserver(draw);
    seen.observe(book);
    const press = (e: Event) => {
      down = e.type === "pointerdown" && !!(e.target as Element).closest(".book-close");
      live();
    };
    const presses = ["pointerdown", "pointerup", "pointercancel"];
    for (const name of presses) book.addEventListener(name, press);
    // emptied by a reset of the graphics chip: drawn again at the next beat
    const again = () => {
      shown = "";
    };
    canvas.addEventListener("contextrestored", again);
    window.addEventListener("webglcontextrestored", again, true);
    const beat = window.setInterval(live, 120);
    return () => {
      seen.disconnect();
      window.clearInterval(beat);
      canvas.removeEventListener("contextrestored", again);
      window.removeEventListener("webglcontextrestored", again, true);
      for (const name of presses) book.removeEventListener(name, press);
    };
  }, [tabs, current]);
  return <canvas ref={ref} className="book-art" aria-hidden="true" />;
}
