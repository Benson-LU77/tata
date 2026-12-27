/**
 * composeYou — your nine frames, cut from the shared wardrobe. Pure and
 * total: bad part ids just skip; the atlas builder still throws on any
 * illegal character, which keeps the whole pipeline honest.
 */

import { drawCast } from "./parts";

export type YouLook = {
  hat: string;
  hair: string;
  acc: string;
  /** coat step on the amber ramp (0 dim .. 3 bright) — always free */
  tone: 0 | 1 | 2 | 3;
};

export const DEFAULT_LOOK: YouLook = {
  hat: "hat.tophat",
  hair: "hair.short",
  acc: "acc.none",
  tone: 1,
};

/** coat ink per tone — the sprite shader swaps the greys for amber */
export const COAT_INKS = ["3", "4", "8", "5"] as const;

export function composeYou(look: YouLook): Record<string, string[]> {
  return drawCast("you", {
    outfit: "coat",
    hat: look.hat,
    hair: look.hair,
    acc: look.acc,
    cloth: COAT_INKS[look.tone] ?? "4",
  });
}
