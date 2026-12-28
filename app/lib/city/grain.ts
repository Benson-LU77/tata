/**
 * How coarse the picture is: device pixels to one drawn pixel.
 *
 * Drawn things only look right at whole multiples of their own pixels. With
 * one grain for every distance they had to stay full size while the towers
 * shrank, until a ferris wheel stood taller than the street behind it. So
 * the grain itself gets finer as you step back: a drawn pixel stays one
 * pixel, keeps its detail, and shrinks with everything else.
 */

import { TEXEL } from "./sprites/data";

/** the usual distance is drawn on a canvas about this many pixels tall */
const VIRTUAL_H = 432;

/** a sprite at under this much of its size is drawn at a clean half or third */
export const HALVE_BELOW = 0.6;

/** the grain at the usual distance and closer; the sky keeps to it always */
export const baseGrain = (dh: number) => Math.max(2, Math.floor(dh / VIRTUAL_H + 0.15));

/** `dh` device pixels tall, `dpr` of them to a CSS pixel, `view` world units
 *  from top to bottom */
export function grainFor(dh: number, dpr: number, view: number): number {
  const trueSize = (dh * TEXEL) / view; // what one drawn pixel should measure
  // rounded, leaning towards legible; past a point there is nothing left to
  // see in it, and four times the pixels to fill
  const finest = Math.ceil(dpr * 0.6);
  return Math.min(baseGrain(dh), Math.max(finest, Math.floor(trueSize + 0.65)));
}

/** the scale a sprite is drawn at, given its true one: what SPRITE_VERT does.
 *  Held to whole steps only while the camera rests */
export function spriteScale(kf: number, resting = true): number {
  return kf < HALVE_BELOW ? 1 / Math.floor(1 / Math.max(kf, 0.05) + 0.5) : Math.max(1, resting ? Math.floor(kf + 0.5) : kf);
}

/** how high a place on a drawing is shown, when the drawing is `r` times the
 *  size the city would have it: it grows from its last row, `foot` below the
 *  ground line, and that row stays where it is */
export const shownUp = (up: number, foot: number, r: number) => (foot + up) * r - foot;
