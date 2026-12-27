/**
 * composeYou — your nine frames, cut from the shared wardrobe. Pure and
 * total: bad part ids just skip; the atlas builder still throws on any
 * illegal character, which keeps the whole pipeline honest.
 */

import type { OutfitId } from "./outfits";
import { drawCast, type HairInk } from "./parts";

/** a step on the amber ramp (0 dim .. 4 cream) — always free */
export type Tone = 0 | 1 | 2 | 3 | 4;

export type YouLook = {
  hat: string;
  hair: string;
  acc: string;
  /** the clothes; the hat too, unless it has a tone of its own */
  tone: Tone;
  /* saves from before there were clothes to change have none of these */
  outfit?: OutfitId;
  hairInk?: HairInk;
  hatTone?: Tone;
};

export const DEFAULT_LOOK: YouLook = {
  hat: "hat.tophat",
  hair: "hair.short",
  acc: "acc.none",
  tone: 1,
};

/** cloth ink per tone — the sprite shader swaps the greys for amber */
export const COAT_INKS = ["3", "4", "8", "5", "9"] as const;

/** an old save filled in with what it always looked like */
export function wholeLook(look: YouLook): Required<YouLook> {
  return {
    ...look,
    outfit: look.outfit ?? "coat",
    hairInk: look.hairInk ?? "dark",
    hatTone: look.hatTone ?? look.tone,
  };
}

export function composeYou(look: YouLook): Record<string, string[]> {
  const { outfit, hat, hair, acc, hairInk, tone, hatTone } = wholeLook(look);
  return drawCast("you", {
    outfit,
    hat,
    hair,
    acc,
    hairInk,
    cloth: COAT_INKS[tone] ?? "4",
    hatCloth: COAT_INKS[hatTone] ?? "4",
  });
}

/** a '1' with skin on both sides is an eye: a lid over it, a lash below */
export const closeEyes = (rows: string[]): string[] => {
  const eye = (y: number, x: number) =>
    rows[y]?.[x] === "1" && "69".includes(rows[y][x - 1] ?? ".") && "69".includes(rows[y][x + 1] ?? ".");
  return rows.map((row, y) => [...row].map((ch, x) => (!eye(y, x) ? ch : eye(y - 1, x) ? "3" : "6")).join(""));
};
