"use client";

import { useEffect, useRef } from "react";

import { AMBER_INK, INK, inkAt } from "../lib/city/sprites/ink";

/** the amber ramp, for drawing "you" the way the city does */
export const AMBER_PAL = AMBER_INK;

/**
 * Rasterises an ASCII sprite once — crisp via pixelated scaling.
 * `dot` draws every pixel at exactly that many CSS pixels, so neighbouring
 * drawings share one grain; `size` instead fits the longer side to a box.
 */
export function PixelIcon({
  rows,
  size = 32,
  dot,
  pal,
}: {
  rows: string[];
  size?: number;
  dot?: number;
  pal?: string[];
}) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const w0 = rows[0]?.length ?? 1;
  const h0 = rows.length || 1;
  // keep the sprite's own proportions — size bounds the longer side
  const scale = dot ?? size / Math.max(w0, h0);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const w = rows[0]?.length ?? 0;
    const h = rows.length;
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const colors = pal ?? INK;
    const paint = () => {
      ctx.clearRect(0, 0, w, h);
      for (let y = 0; y < h; y += 1) {
        for (let x = 0; x < w; x += 1) {
          const ch = rows[y][x];
          if (ch === "." || ch === undefined) continue;
          ctx.fillStyle = colors[inkAt(ch)] ?? colors[4];
          ctx.fillRect(x, y, 1, 1);
        }
      }
    };
    paint();
    // a GPU reset blanks every canvas, and this one is only drawn once: when
    // the city gets its context back (heard on the way down, the event does
    // not bubble) or this canvas does, draw it again
    window.addEventListener("webglcontextrestored", paint, true);
    canvas.addEventListener("contextrestored", paint);
    return () => {
      window.removeEventListener("webglcontextrestored", paint, true);
      canvas.removeEventListener("contextrestored", paint);
    };
  }, [rows, pal]);
  return (
    <canvas
      ref={ref}
      className="depot-thumb"
      style={dot ? { width: w0 * dot, height: h0 * dot } : { width: Math.round(w0 * scale), height: Math.round(h0 * scale) }}
      aria-hidden="true"
    />
  );
}
