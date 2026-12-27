/**
 * Citizens — every resident is dressed from the same wardrobe the Mirror
 * uses: an outfit, a head of hair, the hat of their trade, and a grey of
 * their own. Twelve curated citizens cover the city; a resident's seed
 * picks one for life, and the look IS the profession. Pure composition,
 * baked once.
 */

import type { OutfitId } from "./sprites/outfits";
import { drawCast, type HairInk } from "./sprites/parts";

export type Citizen = {
  profession: string;
  outfit: OutfitId;
  hair: string;
  hairInk: HairInk;
  hat: string;
  acc: string;
  /** the ink their clothes are cut from */
  cloth: string;
};

/** twelve citizens; a resident's look IS their profession, for life —
 *  the order is the seed's index, so it must never change */
export const CITIZENS: Citizen[] = [
  { profession: "stationmaster", outfit: "uniform", hair: "hair.short", hairInk: "silver", hat: "hat.cap", acc: "acc.none", cloth: "4" },
  { profession: "gardener", outfit: "dress", hair: "hair.bob", hairInk: "ash", hat: "hat.strawhat", acc: "acc.apron", cloth: "8" },
  { profession: "courier", outfit: "smock", hair: "hair.short", hairInk: "dark", hat: "hat.none", acc: "acc.satchel", cloth: "8" },
  { profession: "astronomer", outfit: "robe", hair: "hair.long", hairInk: "silver", hat: "hat.hood", acc: "acc.none", cloth: "4" },
  { profession: "baker", outfit: "smock", hair: "hair.short", hairInk: "slate", hat: "hat.toque", acc: "acc.apron", cloth: "4" },
  { profession: "shipwright", outfit: "overalls", hair: "hair.ponytail", hairInk: "dark", hat: "hat.goggles", acc: "acc.none", cloth: "4" },
  { profession: "lampkeeper", outfit: "coat", hair: "hair.long", hairInk: "dark", hat: "hat.none", acc: "acc.scarf", cloth: "4" },
  { profession: "poet", outfit: "coat", hair: "hair.fringe", hairInk: "ash", hat: "hat.none", acc: "acc.none", cloth: "8" },
  { profession: "tailor", outfit: "dress", hair: "hair.twintails", hairInk: "ash", hat: "hat.none", acc: "acc.none", cloth: "5" },
  { profession: "archivist", outfit: "smock", hair: "hair.bob", hairInk: "dark", hat: "hat.none", acc: "acc.none", cloth: "4" },
  { profession: "stargazer", outfit: "robe", hair: "hair.ponytail", hairInk: "slate", hat: "hat.none", acc: "acc.none", cloth: "8" },
  { profession: "neighbour", outfit: "overalls", hair: "hair.short", hairInk: "ash", hat: "hat.beanie", acc: "acc.none", cloth: "8" },
];

export function professionOf(seed: number): string {
  return CITIZENS[seed % CITIZENS.length].profession;
}

/** bake all twelve citizens into atlas-ready frames: npc<i>_<dir>_<frame> */
export function composeCitizens(): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  CITIZENS.forEach((c, i) => Object.assign(out, drawCast(`npc${i}`, c)));
  return out;
}
