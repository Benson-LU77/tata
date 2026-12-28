"use client";

/** The cat on the notebook, the camera and the album is yours: a hand on it,
 *  and it shuts its eyes for a moment. A real button lies over the drawing. */

import { useCallback, useRef, type CSSProperties } from "react";
import type { PetWear } from "../lib/city/sprites/pet";

export type PetAtHand = { name: string; wear: PetWear; onStroke: () => void };
export const STREET_CAT: PetAtHand = { name: "", wear: "collar", onStroke: () => {} };

const PURR_MS = 1800;

/** `purring(now)` is asked by whoever draws it */
export function usePurr(pet: PetAtHand) {
  const at = useRef(-1e9);
  const { onStroke } = pet;
  const stroke = useCallback(() => {
    at.current = performance.now();
    onStroke();
  }, [onStroke]);
  const purring = useCallback((now: number) => now - at.current < PURR_MS, []);
  return { stroke, purring };
}

export function PetKey({ name, style, className, onStroke }: { name: string; style?: CSSProperties; className?: string; onStroke: () => void }) {
  return (
    <button
      type="button"
      className={className}
      style={style}
      aria-label={name}
      onPointerDown={(e) => e.preventDefault()} // the pen stays where it was
      onClick={onStroke}
    />
  );
}
