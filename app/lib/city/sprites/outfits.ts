/**
 * What people wear, neck to shoe. Letters and layers are those of parts.ts.
 * The arms of a standing figure lie over columns 2-5 and 10-13, so from the
 * front only four columns of chest show between them: a detail that is not
 * on those four is not seen, and more than two of them is noise.
 */

import type { Dir, Patch } from "./parts";

type Triple = readonly [light: string, base: string, shade: string];

export type Outfit = {
  /** Watts to unlock; 0 = yours from the start */
  cost: number;
  art: Record<Dir, Patch>;
  /** sleeves in their own cloth; omitted = same as the rest */
  sleeve?: Triple;
  /** the last row of sleeve above the hand */
  cuff?: Triple;
  /** sleeve rows of another colour, by canvas row: stripes, short sleeves */
  bands?: Record<number, Triple>;
  /** what the legs are recoloured to, ink by ink; omitted = plain trousers */
  trouser?: Record<string, string>;
  shoe: Record<string, string>;
  /** the bottom row while walking: it swings with the stride. A skirt stops at
   *  the knee — cut to the ground it hid the walk, and its wearer glided */
  hem?: Record<Dir, Record<"a" | "b", string>>;
  /** the arms are underneath */
  noArms?: boolean;
};

/** bare legs are the ink of the hands: trouser grey vanished into the street */
const SKIN = { "3": "9", "4": "6", "8": "9" };

export const OUTFITS = {
  /* open collar over a pale shirt, one row of buttons */
  coat: {
    cost: 0,
    cuff: ["t", "t", "c"],
    shoe: { "3": "3", "4": "3", "8": "9" },
    art: {
      S: {
        top: 14,
        rows: [
          "...0t755557s0...",
          "....0t7557s0....",
          "....0tc77cs0....",
          "....0tccscs0....",
          "....0tc7scs0....",
          "....0t2cs2s0....",
          "....0ccs0ss0....",
        ],
      },
      E: {
        top: 14,
        rows: [
          "....0ttcc60.....",
          "....0tccc70.....",
          "....0tccccs0....",
          "....0tcccc70....",
          "....0tccccs0....",
          "....0t22ccs0....",
          "....0cccsss0....",
        ],
      },
      N: {
        top: 14,
        rows: [
          "...0tttccccs0...",
          "....0ttcccs0....",
          "....0tccccs0....",
          "....02266220....",
          "....0tcsccs0....",
          "....0tcsccs0....",
          "....0cs0ccs0....",
        ],
      },
    },
  },
  /* a rolled collar and two pale stripes that run on round the sleeves */
  sweater: {
    cost: 40,
    cuff: ["t", "s", "s"],
    bands: { 17: ["7", "7", "9"] },
    shoe: { "3": "9", "4": "9", "8": "7" },
    art: {
      S: {
        top: 14,
        rows: [
          "...0t966669s0...",
          "....0t9999s0....",
          "....0tctccs0....",
          "....07777690....",
          "....0tctccs0....",
          "....06999950....",
          "....0cscscs0....",
        ],
      },
      E: {
        top: 14,
        rows: [
          "....0t9970......",
          "....0tc9960.....",
          "....0tctccs0....",
          "....07777690....",
          "....0tctccs0....",
          "....06999950....",
          "....0cscscs0....",
        ],
      },
      N: {
        top: 14,
        rows: [
          "...0tt9999cs0...",
          "....0tctccs0....",
          "....0ctctcs0....",
          "....07777690....",
          "....0tctccs0....",
          "....06999950....",
          "....0cscscs0....",
        ],
      },
    },
  },
  /* the hood lies open on the shoulders; two short cords, one pocket */
  hoodie: {
    cost: 40,
    cuff: ["t", "s", "s"],
    shoe: { "3": "9", "4": "9", "8": "7" },
    art: {
      S: {
        top: 14,
        rows: [
          "...0ts2222ts0...",
          "....0tt22cs0....",
          "....0t7cc7s0....",
          "....0tccccs0....",
          "....0cssssc0....",
          "....0sttccs0....",
          "....0ssssss0....",
        ],
      },
      E: {
        top: 14,
        rows: [
          "...0ttccs0......",
          "...0tscc70......",
          "....0ttcc7s0....",
          "....0tccccs0....",
          "....0tccccs0....",
          "....0tcssss0....",
          "....0cscscs0....",
        ],
      },
      N: {
        top: 14,
        rows: [
          "...0ttttttcs0...",
          "....0sttcss0....",
          "....0tsssss0....",
          "....0ttcccs0....",
          "....0tccccs0....",
          "....0tccccs0....",
          "....0cscscs0....",
        ],
      },
    },
  },
  /* bib and brace over a pale work shirt, two pockets behind */
  overalls: {
    cost: 40,
    sleeve: ["6", "9", "5"],
    cuff: ["7", "6", "9"],
    trouser: { "3": "s", "4": "c" },
    shoe: { "3": "3", "4": "3", "8": "9" },
    art: {
      S: {
        top: 14,
        rows: [
          "...069t55t950...",
          "....09t99t50....",
          "....0t7cc7s0....",
          "....0tc55cs0....",
          "....0tcsscs0....",
          "....0tccccs0....",
          "....0tcc0cs0....",
        ],
      },
      E: {
        top: 14,
        rows: [
          "....069t960.....",
          "....09tt9c0.....",
          "....0ttcc7s0....",
          "....0tccccs0....",
          "....0tccccs0....",
          "....0t22ccs0....",
          "....0tcccss0....",
        ],
      },
      N: {
        top: 14,
        rows: [
          "...069t99t950...",
          "....099tt950....",
          "....09t99t50....",
          "....0t7cc7s0....",
          "....0tccccs0....",
          "....0t2cs2s0....",
          "....0tcs0cs0....",
        ],
      },
    },
  },
  /* shirt sleeves and a waistcoat */
  smock: {
    cost: 40,
    sleeve: ["7", "6", "9"],
    bands: { 16: ["4", "4", "3"] },
    shoe: { "3": "3", "4": "3", "8": "9" },
    art: {
      S: {
        top: 14,
        rows: [
          "...077t55c690...",
          "....0tt77cs0....",
          "....0ttc7cs0....",
          "....0tcc7cs0....",
          "....0tccscs0....",
          "....0t5cc5s0....",
          "....0cs33cs0....",
        ],
      },
      E: {
        top: 14,
        rows: [
          "....077cc70.....",
          "....0tccc70.....",
          "....0tccc70.....",
          "....0tccccs0....",
          "....0tccc5s0....",
          "....0tccccs0....",
          "....0c3333s0....",
        ],
      },
      N: {
        top: 14,
        rows: [
          "...077tccc690...",
          "....0ttcccs0....",
          "....0tcsccs0....",
          "....0t5665s0....",
          "....0tcsccs0....",
          "....0tcsccs0....",
          "....0cs33cs0....",
        ],
      },
    },
  },
  /* striped, with slippers */
  pajamas: {
    cost: 40,
    sleeve: ["9", "c", "9"],
    cuff: ["7", "7", "6"],
    trouser: { "3": "c", "4": "9" },
    shoe: { "3": "5", "4": "5", "8": "7" },
    art: {
      S: {
        top: 14,
        rows: [
          "...09775577c0...",
          "....09c7c9c0....",
          "....09c2c9c0....",
          "....09c9c9c0....",
          "....09c2c9c0....",
          "....09c9c9c0....",
          "....07777760....",
        ],
      },
      E: {
        top: 14,
        rows: [
          "....09c970......",
          "....09c9c70.....",
          "....09c9c90.....",
          "....09c9c9c0....",
          "....09c9c9c0....",
          "....09c9c9c0....",
          "....07777760....",
        ],
      },
      N: {
        top: 14,
        rows: [
          "...09c7777c90...",
          "....09c9c9c0....",
          "....09c9c9c0....",
          "....09c9c9c0....",
          "....09c9c9c0....",
          "....09c9c9c0....",
          "....07777760....",
        ],
      },
    },
  },
  /* short sleeves, a sash, a skirt with folds */
  dress: {
    cost: 60,
    bands: { 16: ["6", "6", "9"], 17: ["6", "6", "9"], 18: ["6", "6", "9"], 19: ["6", "6", "9"] },
    trouser: SKIN,
    shoe: { "3": "4", "4": "4", "8": "5" },
    hem: {
      S: { a: ".077767767660_..", b: ".._077767767660." },
      E: { a: "..0777677660....", b: "..0777677660...." },
      N: { a: ".._077767767660.", b: ".077767767660_.." },
    },
    art: {
      S: {
        top: 14,
        rows: [
          "...0tt7557cs0...",
          "....0ttccss0....",
          "....07777760....",
          "....0ttc7cs0....",
          "...0ttcsctcs0...",
          "...0tcsctcss0...",
          "..077767767660..",
        ],
      },
      E: {
        top: 14,
        rows: [
          "....0ttcc70.....",
          "....0tcccc0.....",
          "....0777760.....",
          "....0tcccs0.....",
          "...0ttcscss0....",
          "...0tcsctcs0....",
          "...077677660....",
        ],
      },
      N: {
        top: 14,
        rows: [
          "...0tt7777cs0...",
          "....0ttcccs0....",
          "....07766760....",
          "....0t7667s0....",
          "...0ttc67css0...",
          "...0tcsctcss0...",
          "..077767767660..",
        ],
      },
    },
  },
  /* a storm cape over the shoulders, flap pockets, bright boots */
  raincoat: {
    cost: 60,
    cuff: ["5", "5", "8"],
    trouser: { "3": "8", "4": "5" },
    shoe: { "3": "5", "4": "5", "8": "7" },
    art: {
      S: {
        top: 14,
        rows: [
          "...0t967796s0...",
          "....0t9669s0....",
          "....0tt7scs0....",
          "....0ttcscs0....",
          "...0ttt7sccs0...",
          "...0t55cs55s0...",
          "..0tttccsccss0..",
        ],
      },
      E: {
        top: 14,
        rows: [
          "...0967cc90.....",
          "...0996cs70.....",
          "....0ttccs0.....",
          "....0ttcccs0....",
          "...0tttcccs0....",
          "...0t55cccs0....",
          "...0ttcccccs0...",
        ],
      },
      N: {
        top: 14,
        rows: [
          "...0967777690...",
          "....09677690....",
          "....09966990....",
          "....0t5995s0....",
          "...0tttcsccs0...",
          "...0ttccsccs0...",
          "..0tttccsccss0..",
        ],
      },
    },
  },
  /* a star-watcher's robe: pale panel, one clasp, a star on the back */
  robe: {
    cost: 70,
    cuff: ["5", "5", "5"],
    trouser: SKIN,
    shoe: { "3": "4", "4": "4", "8": "5" },
    hem: {
      S: { a: "..0555555550_...", b: "..._0555555550.." },
      E: { a: "..0555555550....", b: "..0555555550...." },
      N: { a: "..._0555555550..", b: "..0555555550_..." },
    },
    art: {
      S: {
        top: 14,
        rows: [
          "...0tt5885cs0...",
          "....0tc55cs0....",
          "....05577550....",
          "....0tc55cs0....",
          "....0tc55cs0....",
          "...0ttc55css0...",
          "...0555555550...",
        ],
      },
      E: {
        top: 14,
        rows: [
          "....0ttcc50.....",
          "....0tccc50.....",
          "....0555570.....",
          "....0tcccc50....",
          "....0tcccs70....",
          "...0ttcccs50....",
          "...055555550....",
        ],
      },
      N: {
        top: 14,
        rows: [
          "...0tt5555cs0...",
          "....0ttcccs0....",
          "....05555550....",
          "....0tc7ccs0....",
          "....0t777cs0....",
          "...0ttc7ccss0...",
          "...0555555550...",
        ],
      },
    },
  },
  /* stationmaster's tunic: epaulettes, two rows of brass, a belt */
  uniform: {
    cost: 70,
    cuff: ["5", "7", "5"],
    trouser: { "3": "s", "4": "c" },
    shoe: { "3": "2", "4": "2", "8": "9" },
    art: {
      S: {
        top: 14,
        rows: [
          "...077c55c760...",
          "....0t5cc5s0....",
          "....0tccccs0....",
          "....0t5cc5s0....",
          "....02277220....",
          "....0tccccs0....",
          "....0cs00cs0....",
        ],
      },
      E: {
        top: 14,
        rows: [
          "....0777c60.....",
          "....0tccc50.....",
          "....0tccccs0....",
          "....0tcccc50....",
          "....02222270....",
          "....0tccccs0....",
          "....0cccsss0....",
        ],
      },
      N: {
        top: 14,
        rows: [
          "...077cccc760...",
          "....0ttcccs0....",
          "....0tcsccs0....",
          "....0tcsccs0....",
          "....02222220....",
          "....0tcsccs0....",
          "....0cs0ccs0....",
        ],
      },
    },
  },
  /* it covers the arms, and the hem swings */
  cape: {
    cost: 70,
    shoe: { "3": "3", "4": "3", "8": "9" },
    noArms: true,
    hem: {
      S: { a: "05555522555550_.", b: "._05555522555550" },
      E: { a: "055555555550....", b: ".05555555550...." },
      N: { a: "05555555555550_.", b: "._05555555555550" },
    },
    art: {
      S: {
        top: 14,
        rows: [
          "...0ttc77ccs0...",
          "..0tttc2cccss0..",
          "..0ttcc2ccsss0..",
          "..0ttcs22ccss0..",
          ".0tttcs22sccss0.",
          ".0ttccs22sccss0.",
          ".05555522555550.",
        ],
      },
      E: {
        top: 14,
        rows: [
          "....0ttc70......",
          "...0tttcs0......",
          "...0ttccc0......",
          "..0ttscccs0.....",
          "..0ttscccs0.....",
          ".0ttsccsccs0....",
          ".05555555550....",
        ],
      },
      N: {
        top: 14,
        rows: [
          "...0tttcccss0...",
          "..0tttcccccss0..",
          "..0ttccsccsss0..",
          "..0ttccsccsss0..",
          ".0tttccsccscss0.",
          ".0tttccsccscss0.",
          ".05555555555550.",
        ],
      },
    },
  },
  /* white shirt, dark tie, dark shoes */
  suit: {
    cost: 80,
    cuff: ["s", "s", "s"],
    trouser: { "3": "s", "4": "c" },
    shoe: { "3": "2", "4": "2", "8": "9" },
    art: {
      S: {
        top: 14,
        rows: [
          "...0t772277s0...",
          "....0t7227s0....",
          "....0t7227s0....",
          "....0tt22ss0....",
          "....0tcc7ss0....",
          "....0tccscs0....",
          "....0cs00cs0....",
        ],
      },
      E: {
        top: 14,
        rows: [
          "....0ttc770.....",
          "....0tcs720.....",
          "....0tccs720....",
          "....0tcccs20....",
          "....0tcccs70....",
          "....0tccccs0....",
          "....0cccsss0....",
        ],
      },
      N: {
        top: 14,
        rows: [
          "...0ttt77ccs0...",
          "....0ttcccs0....",
          "....0ttsccs0....",
          "....0tcsccs0....",
          "....0tcsccs0....",
          "....0tc0ccs0....",
          "....0cs0ccs0....",
        ],
      },
    },
  },
  /* one colour only: it was issued, not bought off the rack */
  spacesuit: {
    cost: 90,
    sleeve: ["7", "6", "9"],
    cuff: ["5", "5", "4"],
    trouser: { "3": "9", "4": "6" },
    shoe: { "3": "5", "4": "5", "8": "7" },
    art: {
      S: {
        top: 14,
        rows: [
          "...0755555590...",
          "....07666690....",
          "....07622690....",
          "....07654690....",
          "....07666690....",
          "....05555540....",
          "....07600690....",
        ],
      },
      E: {
        top: 14,
        rows: [
          "...07755550.....",
          "..055076690.....",
          "..054076660.....",
          "..0540766250....",
          "..0550766690....",
          "...005555540....",
          "....0766690.....",
        ],
      },
      N: {
        top: 14,
        rows: [
          "...0755555590...",
          "....05555540....",
          "....05422450....",
          "....05444450....",
          "....05555540....",
          "....05555540....",
          "....07600690....",
        ],
      },
    },
  },
} satisfies Record<string, Outfit>;

export type OutfitId = keyof typeof OUTFITS;
export const OUTFIT_IDS = Object.keys(OUTFITS) as OutfitId[];
