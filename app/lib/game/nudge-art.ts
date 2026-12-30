/**
 * The picture beside a reminder: one thing out of the city, against its sky.
 * The phone crops it square when folded and shows all of it when held, so the
 * thing itself stands in the middle square and the stars fill the sides.
 */

import type { Closeness } from "../city/pet";
import { ALL_INK, INK, inkAt } from "../city/sprites/ink";
import { composePet, type PetWear } from "../city/sprites/pet";
import { NOTEBOOK_COVER, PAGE_TO_BUILDING } from "./icons";
import type { NudgePic } from "./nudge";

const SKY = "#0b0d12";
const COVER_PAL = ["#050608", "#4b505b", "#2a2e36", "#d9dbe2", "#6e737e", "#9da1ab", "#e0a94e", "#c9ccd4"];

/** a full disc in the moon's own greys, with a few seas on it */
const MOON: string[] = Array.from({ length: 18 }, (_, y) =>
  Array.from({ length: 18 }, (_, x) => {
    if (Math.hypot(x - 8.5, y - 8.5) > 8.8) return ".";
    const sea = [[5, 6, 2.2], [11, 5, 1.6], [10, 11, 2.6], [5, 12, 1.2]].some(([a, b, r]) => Math.hypot(x - a, y - b) < r);
    return sea ? "6" : "7";
  }).join(""),
);

/** the greys, then the ambers of a lit doorway */
const TOWER_PAL = [...INK, "#e0a84f", "#9a6a2a", "#f6d08a"];
const TOWER = PAGE_TO_BUILDING.slice(0, 27).map((r) => r.slice(20));

function drawing(pic: NudgePic, wear: PetWear, close: Closeness): { rows: string[]; pal: string[] } {
  if (pic === "moon") return { rows: MOON, pal: ALL_INK };
  if (pic === "tower") return { rows: TOWER, pal: TOWER_PAL };
  if (pic === "book") return { rows: NOTEBOOK_COVER, pal: COVER_PAL };
  return { rows: composePet(wear, close).pet_S_i, pal: ALL_INK };
}

const WIDE = 960;
const TALL = 540;

/** a PNG, as the base64 the shell's wire carries */
export function nudgePicture(pic: NudgePic, wear: PetWear, close: Closeness): string {
  const { rows, pal } = drawing(pic, wear, close);
  const canvas = document.createElement("canvas");
  canvas.width = WIDE;
  canvas.height = TALL;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = SKY;
  ctx.fillRect(0, 0, WIDE, TALL);
  const dot = Math.floor(TALL / (Math.max(rows.length, rows[0].length) + 5));
  // stars on the same grain as the thing they hang behind, clear of the middle
  for (let i = 0; i < 16; i += 1) {
    const x = Math.floor(((i * 0.618) % 1) * (WIDE / dot));
    const y = Math.floor(((i * 0.414 + 0.13) % 1) * (TALL / dot));
    if (Math.abs(x * dot - WIDE / 2) < TALL / 2) continue;
    ctx.fillStyle = i % 3 ? "#4b505b" : "#c9ccd4";
    ctx.fillRect(x * dot, y * dot, dot, dot);
  }
  const left = Math.round((WIDE - rows[0].length * dot) / 2);
  const top = Math.round((TALL - rows.length * dot) / 2);
  rows.forEach((row, y) =>
    [...row].forEach((ch, x) => {
      if (ch === ".") return;
      ctx.fillStyle = pal[inkAt(ch)] ?? pal[4];
      ctx.fillRect(left + x * dot, top + y * dot, dot, dot);
    }),
  );
  return canvas.toDataURL("image/png").split(",")[1];
}
