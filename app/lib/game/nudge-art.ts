/**
 * The picture beside a reminder: your cat doing what the line says, against
 * the city's sky. The phone crops it square when folded and shows all of it
 * when held, so the scene stands in the middle square and stars fill the sides.
 */

import type { Closeness } from "../city/pet";
import { ALL_INK, INK, inkAt } from "../city/sprites/ink";
import { composePet, type PetWear } from "../city/sprites/pet";
import { PAGE_TO_BUILDING } from "./icons";
import type { NudgePic } from "./nudge";

const SKY = "#0b0d12";

const OPEN_BOOK = [
  ".000000000000000000000.",
  "07777777777977777777770",
  "07555555577977555555570",
  "07777777777977777777770",
  "07555557777977555577770",
  "0777777777797777777e770",
  "0999999999909999999e990",
  ".000000000000000000e00.",
];
const OLD_BOOK = [
  "0000000000000",
  "0433333f37570",
  "0433333f37570",
  "0477773f37570",
  "0433333f37570",
  "0477773f37570",
  "0433333f37570",
  "0433333f37570",
  "0433333f37570",
  "0433333f37570",
  "0000000000000",
];
/** over the edge of what it is holding */
const PAWS = ["0660.....0660", "0660.....0660", ".00.......00."];
/** one square left, and it is lit */
const CALENDAR = [
  "..0..0..0..0...",
  "000000000000000",
  "033333333333330",
  "033333333333330",
  "077777777777770",
  "075757575757570",
  "077777777777770",
  "075757575757570",
  "077777777777770",
  "0757575757ff770",
  "0777777777ff770",
  "099999999999990",
  "000000000000000",
];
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

/** the front view with other eyes: rows 5 and 6 are where they are */
const eyed = (rows: string[], patches: [row: number, col: number, ink: string][]): string[] =>
  rows.map((r, y) => patches.reduce((s, [at, x, ink]) => (at === y ? s.slice(0, x) + ink + s.slice(x + ink.length) : s), r));
const ASIDE: Parameters<typeof eyed>[1] = [[5, 3, "07"], [6, 3, "07"]];
const HALF_SHUT: Parameters<typeof eyed>[1] = [[5, 2, "4445555444"]];

type Layer = { rows: string[]; x: number; y: number; pal?: string[] };
export type NudgeWho = {
  wear: PetWear;
  close: Closeness;
  /** you from the front, in greys: they are turned to amber here */
  you: string[];
};

/** what stands where, back to front, and how many of the picture's pixels a dot is */
export function nudgeScene(pic: NudgePic, { wear, close, you }: NudgeWho): { dot: number; layers: Layer[] } {
  const cat = composePet(wear, close);
  const at = (rows: string[], x = 0, y = 0, pal?: string[]): Layer => ({ rows, x, y, pal });
  switch (pic) {
    case "facing":
      return { dot: 27, layers: [at(cat.pet_S_i)] };
    case "aside":
      return { dot: 22, layers: [at(eyed(cat.pet_S_i, ASIDE), 4), at(OPEN_BOOK, 0, 12)] };
    case "lying":
      return { dot: 22, layers: [at(cat.pet_curl, 2), at(OPEN_BOOK, 0, 9)] };
    case "tower":
      return { dot: 18, layers: [at(TOWER, 13, 0, TOWER_PAL), at(cat.pet_E_bat, 0, 12)] };
    case "beside": {
      const amber = you.map((r) => r.replace(/\d/g, (ch) => String.fromCharCode(97 + Number(ch))));
      return { dot: 20, layers: [at(amber), at(cat.pet_S_shut, 12, 9)] };
    }
    case "close":
      return { dot: 38, layers: [at(eyed(cat.pet_S_i, HALF_SHUT).slice(0, 13))] };
    case "oldbook":
      return { dot: 24, layers: [at(cat.pet_S_i), at(OLD_BOOK, 0, 10), at(PAWS, 0, 9)] };
    case "calendar":
      return { dot: 19, layers: [at(CALENDAR, 1, 13), at(cat.pet_E_i)] };
    case "moon":
      return { dot: 19, layers: [at(MOON, 9), at(cat.pet_N_i, 0, 12)] };
  }
}

export const NUDGE_WIDE = 960;
export const NUDGE_TALL = 540;
/** the grain the stars are on, whatever stands in front of them */
const STAR = 20;

/** a PNG, as the base64 the shell's wire carries */
export function nudgePicture(pic: NudgePic, who: NudgeWho): string {
  const { dot, layers } = nudgeScene(pic, who);
  const canvas = document.createElement("canvas");
  canvas.width = NUDGE_WIDE;
  canvas.height = NUDGE_TALL;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = SKY;
  ctx.fillRect(0, 0, NUDGE_WIDE, NUDGE_TALL);
  for (let i = 0; i < 16; i += 1) {
    const x = Math.floor(((i * 0.618) % 1) * (NUDGE_WIDE / STAR)) * STAR;
    const y = Math.floor(((i * 0.414 + 0.13) % 1) * (NUDGE_TALL / STAR)) * STAR;
    if (Math.abs(x - NUDGE_WIDE / 2) < NUDGE_TALL / 2) continue; // clear of the middle
    ctx.fillStyle = i % 3 ? "#4b505b" : "#c9ccd4";
    ctx.fillRect(x, y, STAR, STAR);
  }
  const wide = Math.max(...layers.map((l) => l.x + l.rows[0].length));
  const tall = Math.max(...layers.map((l) => l.y + l.rows.length));
  const left = Math.round((NUDGE_WIDE - wide * dot) / 2);
  const top = Math.round((NUDGE_TALL - tall * dot) / 2);
  for (const { rows, x: x0, y: y0, pal = ALL_INK } of layers)
    rows.forEach((row, y) =>
      [...row].forEach((ch, x) => {
        if (ch === ".") return;
        ctx.fillStyle = pal[inkAt(ch)] ?? pal[4];
        ctx.fillRect(left + (x0 + x) * dot, top + (y0 + y) * dot, dot, dot);
      }),
    );
  return canvas.toDataURL("image/png").split(",")[1];
}
