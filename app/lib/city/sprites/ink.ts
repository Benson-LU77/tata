/**
 * The inks every hand-drawn pixel is mixed from — one table for the city,
 * the Mirror and the shelves, so a drawing looks the same wherever it hangs.
 *
 * '0'-'7' are the city's eight greys (PALETTE v0..v7). '8' and '9' are the
 * two half-steps the sprites alone may use: the jump from v4 to v5 and from
 * v5 to v6 is too wide to model a sleeve or a leaf with.
 *   dark → light:  0 1 2 3 4 8 5 9 6 7
 */

import { PALETTE } from "../palette";

export const INK: string[] = [
  PALETTE.v0,
  PALETTE.v1,
  PALETTE.v2,
  PALETTE.v3,
  PALETTE.v4,
  PALETTE.v5,
  PALETTE.v6,
  PALETTE.v7,
  "#696e78",
  "#aaaeb6",
];

/** the same ten steps in amber — only ever worn by you, and by the bell that
 *  says a cat is yours */
export const AMBER_INK: string[] = [
  "#06070a",
  "#2a1f10",
  "#4a3418",
  "#7c5a2c",
  "#b07f3e",
  "#e0a84f",
  "#f2e3c8",
  "#fbf5e6",
  "#c8934a",
  "#e6c795",
];

/** both ramps in one table, the way the shader keeps them */
export const ALL_INK: string[] = [...INK, ...AMBER_INK];

/** where a drawn character sits in ALL_INK: '0'-'9' grey, 'a'-'j' the same
 *  ten steps in amber */
export const inkAt = (ch: string): number => (ch >= "a" ? ch.charCodeAt(0) - 87 : ch.charCodeAt(0) - 48);

/** characters a finished sprite may contain */
export const LEGAL_INK = ".0123456789";

/** ten steps of night masonry, dark to light. Walls live in 2-6 so people
 *  and trees always stand out against them; 8 and 9 are lit windows. The
 *  frame loop lifts these with the hour, like the ground palette. */
export const STONE_INK = [
  "#07080b", "#0c0e12", "#12151a", "#1b1f26", "#262b33",
  "#343a45", "#474e5a", "#5e6672", "#9aa1ab", "#dcdfe4",
] as const;
