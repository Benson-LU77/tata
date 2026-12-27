/**
 * The wardrobe — every person in the city, you included, is dressed from
 * this file. A figure is a 16×24 canvas built up in layers:
 *
 *   legs → outfit → satchel/apron → arms → lantern/camera → head → hair → hat
 *   → scarf
 *
 * Legs and arms carry the walk; everything else is one drawing per
 * direction, though hems, loose hair and lanterns swing a pixel with it.
 * Clothes are in outfits.ts, hats, hair and extras here. Rows 0-3 are headroom for hats, 4-13 the head, 14-20 the
 * torso, 20-23 the legs.
 *
 * Characters (none of these letters reach the atlas — resolve() below
 * turns them into inks):
 *   '.' keep what's underneath   '_' erase to transparent
 *   'c' cloth   't' cloth in the light   's' cloth in shadow
 *   'a' sleeve  'b' sleeve in the light  'd' sleeve in shadow
 *   'h' hair    'g' hair catching light  'k' hair in shadow
 *   '0'-'9' literal inks (see ink.ts; '0' is the outline, as everywhere)
 */

import { OUTFITS, type Outfit, type OutfitId } from "./outfits";

export type Dir = "S" | "E" | "N";
export type Beat = "i" | "a" | "b";
export type PartSlot = "hat" | "hair" | "acc";

export type Patch = { top: number; rows: string[] };

export type Part = {
  id: string;
  slot: PartSlot;
  /** Watts to unlock; 0 = yours from the start */
  cost: number;
  art: Partial<Record<Dir, Patch>>;
  /** the hat covers the crown: hair above its brim is tucked away */
  crown?: boolean;
  /** drawn last, over chin and hair (scarves) */
  over?: boolean;
  /** stands out past the head: tucked in beside a hat that covers the crown */
  full?: boolean;
  /** from these sides it is in front of the arms, not under them */
  held?: Dir[];
  sway?: Sway;
};

/** which way it swings on each of the two steps, in pixels, from a row down */
type Sway = Record<Dir, readonly [a: number, b: number]> & {
  from: number;
  /** a pair that moves together and apart, not side to side */
  pinch?: boolean;
};

export const FIGURE_W = 16;
export const FIGURE_H = 24;
/** the torso row that folds away when a stride lowers the body one pixel */
const FOLD_ROW = 19;

/* ---------------------------------------------------------------- legs */

const LEGS: Record<Dir, Record<Beat, string[]>> = {
  S: {
    i: [
      "....04400340....",
      "....04400340....",
      "....08300830....",
      "....000..000....",
    ],
    a: [
      "....04400340....",
      "....04400830....",
      "....0830.000....",
      "....0000........",
    ],
    b: [
      "....04400340....",
      "....08300340....",
      "....000.0830....",
      "........0000....",
    ],
  },
  N: {
    i: [
      "....04400340....",
      "....04400340....",
      "....03300330....",
      "....000..000....",
    ],
    a: [
      "....04400340....",
      "....04400330....",
      "....0330.000....",
      "....0000........",
    ],
    b: [
      "....04400340....",
      "....03300340....",
      "....000.0330....",
      "........0000....",
    ],
  },
  E: {
    i: [
      ".....044430.....",
      ".....044430.....",
      ".....0338300....",
      ".....0000000....",
    ],
    a: [
      "....03344400....",
      "...0330.04440...",
      "..0330...03830..",
      "..000....00000..",
    ],
    b: [
      "....04433300....",
      "...0440.03330...",
      "..0380...03330..",
      "..000....00000..",
    ],
  },
};

/* ---------------------------------------------------------------- arms */

const ARMS: Record<Dir, Record<Beat, Patch>> = {
  S: {
    i: {
      top: 15,
      rows: [
        "..0bbd....dad0..",
        "..0bad....dad0..",
        "..0ba0....0ad0..",
        "..0660....0690..",
        "...00......00...",
      ],
    },
    a: {
      top: 15,
      rows: [
        "..0bbd....dad0..",
        "..0bad....dad0..",
        "..0ba0....0690..",
        "..0ba0.....00...",
        "..0660..........",
        "...00...........",
      ],
    },
    b: {
      top: 15,
      rows: [
        "..0bbd....dad0..",
        "..0bad....dad0..",
        "..0660....0ad0..",
        "...00.....0ad0..",
        "..........0690..",
        "...........00...",
      ],
    },
  },
  N: {
    i: {
      top: 15,
      rows: [
        "..0bbd....dad0..",
        "..0bad....dad0..",
        "..0ba0....0ad0..",
        "..0660....0690..",
        "...00......00...",
      ],
    },
    a: {
      top: 15,
      rows: [
        "..0bbd....dad0..",
        "..0bad....dad0..",
        "..0660....0ad0..",
        "...00.....0ad0..",
        "..........0690..",
        "...........00...",
      ],
    },
    b: {
      top: 15,
      rows: [
        "..0bbd....dad0..",
        "..0bad....dad0..",
        "..0ba0....0690..",
        "..0ba0.....00...",
        "..0660..........",
        "...00...........",
      ],
    },
  },
  E: {
    i: {
      top: 15,
      rows: [
        "......bbd.......",
        "......bad.......",
        "......bad.......",
        "......bad.......",
        "......669.......",
      ],
    },
    // the near arm swings against the near leg, in its own thin outline —
    // without one it melted into the coat
    a: {
      top: 15,
      rows: [
        ".....0bbd0......",
        "......0bba0.....",
        ".......0bba0....",
        "........0660....",
        ".........000....",
      ],
    },
    b: {
      top: 15,
      rows: [
        ".....0bba0......",
        "....0bba0.......",
        "...0bba0........",
        "...0660.........",
        "...000..........",
      ],
    },
  },
};

/* ---------------------------------------------------------------- head */

const HEAD: Record<Dir, Patch> = {
  S: {
    top: 4,
    rows: [
      ".....000000.....",
      "...0066666600...",
      "..066666666660..",
      "..066666666660..",
      "..066666666660..",
      "..066666666660..",
      "..066166661660..",
      "..066166661660..",
      "..069666666960..",
      "...0055995500...",
    ],
  },
  E: {
    top: 4,
    rows: [
      ".....000000.....",
      "...006666660....",
      "..06666666660...",
      "..066666666660..",
      "..066666666660..",
      "..066666666660..",
      "..066666661660..",
      "..066696661660..",
      "...06996666690..",
      "....005599900...",
    ],
  },
  N: {
    top: 4,
    rows: [
      ".....000000.....",
      "...0066666600...",
      "..066666666660..",
      "..066666666660..",
      "..066666666660..",
      "..066666666660..",
      "..066666666690..",
      "..066666666990..",
      "...0666666990...",
      "....00999900....",
    ],
  },
};

/* ------------------------------------------------------------ wardrobe */

export const PARTS: Part[] = [
  {
    id: "hat.none",
    slot: "hat",
    cost: 0,
    art: {},
  },
  {
    id: "hat.tophat",
    slot: "hat",
    cost: 0,
    crown: true,
    art: {
      S: {
        top: 0,
        rows: [
          "....00000000....",
          "...0ttcccccs0...",
          "...0ttcccccs0...",
          "...0ttcccccs0...",
          "...0tcccccss0...",
          "...0222222220...",
          ".000tttcccss000.",
          ".0ttccccccccss0.",
          "..000000000000..",
        ],
      },
      E: {
        top: 0,
        rows: [
          "....00000000....",
          "...0ttcccccs0...",
          "...0ttcccccs0...",
          "...0ttcccccs0...",
          "...0tcccccss0...",
          "...0222222220...",
          ".000tttcccss000.",
          ".0ttccccccccss0.",
          "..000000000000..",
        ],
      },
      N: {
        top: 0,
        rows: [
          "....00000000....",
          "...0ttcccccs0...",
          "...0ttcccccs0...",
          "...0ttcccccs0...",
          "...0tcccccss0...",
          "...0222222220...",
          ".000tttcccss000.",
          ".0ttccccccccss0.",
          "..000000000000..",
        ],
      },
    },
  },
  {
    id: "hat.beanie",
    slot: "hat",
    cost: 0,
    crown: true,
    art: {
      S: {
        top: 1,
        rows: [
          "......0000......",
          ".....07t7t0.....",
          ".....0t7tc0.....",
          "....00tcts00....",
          "...0tctctcss0...",
          "..0tctctcscss0..",
          "..0tctctcscss0..",
          "..077777766660..",
          "..097979595950..",
          "...0000000000...",
        ],
      },
      E: {
        top: 1,
        rows: [
          ".....0000.......",
          "....07t7t0......",
          "....0t7tc0......",
          "....00tcts00....",
          "...0tctctcss0...",
          "..0tctctcscss0..",
          "..0tctctcscss0..",
          "..077777766660..",
          "..097979595950..",
          "...0000000000...",
        ],
      },
      N: {
        top: 1,
        rows: [
          "......0000......",
          ".....07t7t0.....",
          ".....0t7tc0.....",
          "....00tcts00....",
          "...0tctctcss0...",
          "..0tctctcscss0..",
          "..0tctctcscss0..",
          "..077777766660..",
          "..097979595950..",
          "...0000000000...",
        ],
      },
    },
  },
  {
    id: "hat.cap",
    slot: "hat",
    cost: 45,
    crown: true,
    art: {
      S: {
        top: 2,
        rows: [
          ".....000000.....",
          "...00tttccc00...",
          "..0tttccccccs0..",
          "..0ttcc77cccs0..",
          "...0ccc77css0...",
          "..022222222220..",
          "..045555554440..",
          "...0000000000...",
        ],
      },
      E: {
        top: 2,
        rows: [
          ".....000000.....",
          "...00tttccc00...",
          "..0tttccccccs0..",
          "..0ttccccc77s0..",
          "..0tcccccc7ss0..",
          "..0222222222200.",
          "...0000004555550",
          ".........000000.",
        ],
      },
      N: {
        top: 2,
        rows: [
          ".....000000.....",
          "...00tttccc00...",
          "..0tttccccccs0..",
          "..0ttcccccccs0..",
          "..0tccccccsss0..",
          "..022222222220..",
          "...0000000000...",
        ],
      },
    },
  },
  {
    id: "hat.strawhat",
    slot: "hat",
    cost: 45,
    crown: true,
    art: {
      S: {
        top: 2,
        rows: [
          ".....000000.....",
          "....07696950....",
          "...0769695950...",
          "...0222222220...",
          ".00769696959500.",
          "0769696959595850",
          "0000000000000000",
        ],
      },
      E: {
        top: 2,
        rows: [
          ".....000000.....",
          "....07696950....",
          "...0769695950...",
          "...0222222220...",
          ".00769696959500.",
          "0769696959595850",
          "0000000000000000",
        ],
      },
      N: {
        top: 2,
        rows: [
          ".....000000.....",
          "....07696950....",
          "...0769695950...",
          "...0222222220...",
          ".00769696959500.",
          "0769696959595850",
          "0000000000000000",
        ],
      },
    },
  },
  {
    id: "hat.bucket",
    slot: "hat",
    cost: 45,
    crown: true,
    art: {
      S: {
        top: 1,
        rows: [
          "....00000000....",
          "...0ttccccss0...",
          "...0ttccccss0...",
          "..0tttccccsss0..",
          "..022222222220..",
          ".0ttcctccsccss0.",
          "0ttcccccccccsss0",
          "0000000000000000",
        ],
      },
      E: {
        top: 1,
        rows: [
          "....00000000....",
          "...0ttccccss0...",
          "...0ttccccss0...",
          "..0tttccccsss0..",
          "..022222222220..",
          ".0ttcctccsccss0.",
          "0ttcccccccccsss0",
          "0000000000000000",
        ],
      },
      N: {
        top: 1,
        rows: [
          "....00000000....",
          "...0ttccccss0...",
          "...0ttccccss0...",
          "..0tttccccsss0..",
          "..022222222220..",
          ".0ttcctccsccss0.",
          "0ttcccccccccsss0",
          "0000000000000000",
        ],
      },
    },
  },
  {
    id: "hat.beret",
    slot: "hat",
    cost: 45,
    crown: true,
    art: {
      S: {
        top: 2,
        rows: [
          "......00........",
          "....00tt0000....",
          "..00tttcccccc0..",
          ".0tttcccccccss0.",
          ".0ttccccccccss0.",
          "..0sscccccsss0..",
          "...0222222220...",
        ],
      },
      E: {
        top: 2,
        rows: [
          ".....00.........",
          "...00tt0000.....",
          ".00tttcccccc0...",
          "0tttcccccccss0..",
          "0ttccccccccsss0.",
          ".0sscccccssss0..",
          "..022222222220..",
        ],
      },
      N: {
        top: 2,
        rows: [
          "........00......",
          "....0000tt00....",
          "..0ttttccccc00..",
          ".0tttcccccccss0.",
          ".0ttccccccccss0.",
          "..0sscccccsss0..",
          "...0222222220...",
        ],
      },
    },
  },
  {
    id: "hat.toque",
    slot: "hat",
    cost: 45,
    crown: true,
    art: {
      S: {
        top: 0,
        rows: [
          "....000.0000....",
          "...0777077690...",
          "..077777776690..",
          "..077767769690..",
          "..097767769690..",
          "...0967769650...",
          "...0777766660...",
          "...0999999990...",
          "....00000000....",
        ],
      },
      E: {
        top: 0,
        rows: [
          "...0000.000.....",
          "..07777077600...",
          "..077777776690..",
          "..077767769690..",
          "..097767769690..",
          "...0967769650...",
          "...0777766660...",
          "...0999999990...",
          "....00000000....",
        ],
      },
      N: {
        top: 0,
        rows: [
          "....000.0000....",
          "...0777077690...",
          "..077777776690..",
          "..077767769690..",
          "..097767769690..",
          "...0967769650...",
          "...0777766660...",
          "...0999999990...",
          "....00000000....",
        ],
      },
    },
  },
  {
    id: "hat.goggles",
    slot: "hat",
    cost: 45,
    art: {
      S: {
        top: 5,
        rows: [
          "....00000000....",
          "..205760057602..",
          "..204550045502..",
          "...0000000000...",
        ],
      },
      E: {
        top: 5,
        rows: [
          "........0000....",
          "..222222057600..",
          "..022222045500..",
          "........0000....",
        ],
      },
      N: {
        top: 6,
        rows: [
          "..022222222220..",
          "..033333333330..",
        ],
      },
    },
  },
  {
    id: "hat.nightcap",
    slot: "hat",
    cost: 45,
    crown: true,
    art: {
      S: {
        top: 1,
        rows: [
          ".....000000.....",
          "....0tt9cc900...",
          "...0tt9cc9cc900.",
          "..0tt9cc9cc90cs0",
          "..0t9cc9cc9c0cs0",
          "..07777777660770",
          "..09696969690790",
          "...000000000.00.",
        ],
      },
      E: {
        top: 1,
        rows: [
          ".....000000.....",
          "...00tt9cc90....",
          ".00tt9cc9cc90...",
          "0tc0t9cc9cc9c0..",
          "0tc09cc9cc9cs0..",
          "07707777777660..",
          "07906969696960..",
          ".00.0000000000..",
        ],
      },
      N: {
        top: 1,
        rows: [
          ".....000000.....",
          "...00tt9cc90....",
          ".00tt9cc9cc90...",
          "0tc0t9cc9cc9c0..",
          "0tc09cc9cc9cs0..",
          "07707777777660..",
          "07906969696960..",
          ".00.0000000000..",
        ],
      },
    },
  },
  {
    id: "hat.catears",
    slot: "hat",
    cost: 45,
    art: {
      S: {
        top: 1,
        rows: [
          "..00........00..",
          "..0t0......0s0..",
          "..0t70....07s0..",
          "..0t7c0..0c7s0..",
        ],
      },
      E: {
        top: 1,
        rows: [
          "......00........",
          ".....0tc0.......",
          ".....0t7c0......",
          "....0tt7cs0.....",
        ],
      },
      N: {
        top: 1,
        rows: [
          "..00........00..",
          "..0t0......0s0..",
          "..0tc0....0cs0..",
          "..0tcc0..0ccs0..",
        ],
      },
    },
  },
  {
    id: "hat.headphones",
    slot: "hat",
    cost: 60,
    art: {
      S: {
        top: 2,
        rows: [
          "....00000000....",
          "...0555555550...",
          "..050......050..",
          ".050........050.",
          ".050........050.",
          ".000........000.",
          "0770........0540",
          "0750........0540",
          "0750........0440",
          ".00..........00.",
        ],
      },
      E: {
        top: 2,
        rows: [
          "......0000......",
          "......0550......",
          "......0550......",
          "......0550......",
          "......0550......",
          ".....077550.....",
          ".....075540.....",
          ".....075540.....",
          ".....055440.....",
          "......0000......",
        ],
      },
      N: {
        top: 2,
        rows: [
          "....00000000....",
          "...0555555550...",
          "..050......050..",
          ".050........050.",
          ".050........050.",
          ".000........000.",
          "0770........0540",
          "0750........0540",
          "0750........0440",
          ".00..........00.",
        ],
      },
    },
  },
  {
    id: "hat.hood",
    slot: "hat",
    cost: 70,
    crown: true,
    art: {
      S: {
        top: 2,
        rows: [
          "......0000......",
          "....00tttc00....",
          "...0tttccccs0...",
          "..0tttcccccss0..",
          ".0tttccccccsss0.",
          ".0ttc000000scs0.",
          ".0tt0......0cs0.",
          ".0t0........0s0.",
          ".0t0........0s0.",
          ".0t0........0s0.",
          ".0tc0......0cs0.",
          "..0ttc0000css0..",
          "...0ttcccccs0...",
        ],
      },
      E: {
        top: 2,
        rows: [
          "....0000........",
          "...0tttc000.....",
          "..0tttcccccs0...",
          ".0tttccccccss0..",
          ".0ttccccccccss0.",
          ".0ttccccs0000s0.",
          ".0tccccs0....00.",
          ".0tcccs0........",
          ".0tcccs0........",
          ".0tcccs0........",
          "..0tcccs0.......",
          "..0ttcccs000....",
          "...0ttcccss0....",
        ],
      },
      N: {
        top: 2,
        rows: [
          "......0000......",
          "....00tttc00....",
          "...0tttccccs0...",
          "..0tttcccccss0..",
          ".0tttccccccsss0.",
          ".0ttccccccccss0.",
          ".0ttccccccccss0.",
          ".0tcccccccccss0.",
          ".0tcccccccccss0.",
          ".0tcccccccccss0.",
          ".0ttccccccccss0.",
          "..0ttccccccss0..",
          "...0ttccccss0...",
        ],
      },
    },
  },
  {
    id: "hat.wizard",
    slot: "hat",
    cost: 70,
    crown: true,
    art: {
      S: {
        top: 0,
        rows: [
          "........000.....",
          "......00ts0.....",
          ".....0ttcs0.....",
          "....0ttc7cs0....",
          "...0ttc777ss0...",
          "...0555775550...",
          ".00tttccccsss00.",
          "0ttcccccccccsss0",
          "0000000000000000",
        ],
      },
      E: {
        top: 0,
        rows: [
          "........000.....",
          "......00ts0.....",
          ".....0ttcs0.....",
          "....0ttc7cs0....",
          "...0ttc777ss0...",
          "...0555775550...",
          ".00tttccccsss00.",
          "0ttcccccccccsss0",
          "0000000000000000",
        ],
      },
      N: {
        top: 0,
        rows: [
          "........000.....",
          "......00ts0.....",
          ".....0ttcs0.....",
          "....0ttc7cs0....",
          "...0ttc777ss0...",
          "...0555775550...",
          ".00tttccccsss00.",
          "0ttcccccccccsss0",
          "0000000000000000",
        ],
      },
    },
  },
  {
    id: "hat.crown",
    slot: "hat",
    cost: 90,
    art: {
      S: {
        top: 1,
        rows: [
          "...00..00..00...",
          "...0500550050...",
          "...0550550550...",
          "...0525775290...",
          "...0888888880...",
        ],
      },
      E: {
        top: 1,
        rows: [
          "...00..00..00...",
          "...0500550050...",
          "...0550550550...",
          "...0525775290...",
          "...0888888880...",
        ],
      },
      N: {
        top: 1,
        rows: [
          "...00..00..00...",
          "...0500550050...",
          "...0550550550...",
          "...0525775290...",
          "...0888888880...",
        ],
      },
    },
  },
  {
    id: "hat.helmet",
    slot: "hat",
    cost: 90,
    art: {
      S: {
        top: 1,
        rows: [
          "_____000000_____",
          "___0077777700___",
          "__077666666990__",
          "_07700000000990_",
          "_070.77.....090_",
          "_070.7......090_",
          "_070........090_",
          "_070........090_",
          "_070........090_",
          "_070........090_",
          "_070........090_",
          "_0770......0990_",
          "__055555555550__",
          "________________",
          "________________",
          "________________",
          "________________",
          "________________",
        ],
      },
      E: {
        top: 1,
        rows: [
          "_____000000_____",
          "___0077777700___",
          "__077766666990__",
          "_07776600000090_",
          "_077660.77...90_",
          "_077660......90_",
          "_077660......90_",
          "_077660......90_",
          "_077660......90_",
          "_077660......90_",
          "_077660......90_",
          "_07776600000990_",
          "__055555555550__",
          "________________",
          "________________",
          "________________",
          "________________",
          "________________",
        ],
      },
      N: {
        top: 1,
        rows: [
          "_____000000_____",
          "___0077777700___",
          "__077777666990__",
          "_07777776666990_",
          "_07777776666990_",
          "_07777776666990_",
          "_07777588566990_",
          "_07777588566990_",
          "_07777776666990_",
          "_07777776666990_",
          "_07777776666990_",
          "_07766666669990_",
          "__055555555550__",
          "________________",
          "________________",
          "________________",
          "________________",
          "________________",
        ],
      },
    },
  },
  {
    id: "hair.short",
    slot: "hair",
    cost: 0,
    art: {
      S: {
        top: 3,
        rows: [
          "......00.0......",
          ".....0hh0h0.....",
          "...00hggghhh0...",
          "..0hhgghhhhhh0..",
          "..0hghhhhhhhk0..",
          "..0hhh6hh6hhk0..",
          "..0h66666666k0..",
        ],
      },
      E: {
        top: 3,
        rows: [
          "......00.0......",
          ".....0hh0h0.....",
          "...00hggghhh0...",
          "..0hhgghhhhhh0..",
          "..0hghhhhhhhh0..",
          "..0hhhhhhh6h60..",
          "..0hhhhhh66660..",
          "..0khhh6........",
          "..0khh6.........",
          "...0k...........",
        ],
      },
      N: {
        top: 3,
        rows: [
          "......00.0......",
          ".....0hh0h0.....",
          "...00hggghhh0...",
          "..0hhgghhhhhh0..",
          "..0hghhhkhhhh0..",
          "..0hhghhkhhgk0..",
          "..0hhghkhhhhk0..",
          "..0hkhhkhhkkk0..",
          "..06hkhhkhkk60..",
          "...0khkhkhkk0...",
          "....00k66k00....",
        ],
      },
    },
  },
  {
    id: "hair.fringe",
    slot: "hair",
    cost: 0,
    art: {
      S: {
        top: 4,
        rows: [
          ".....000000.....",
          "...00hhhhhh00...",
          "..0hhggggghhh0..",
          "..0hghhhhhhhh0..",
          "..0hhhhhhhhhk0..",
          "..0hhhhhhhhhk0..",
          "..0hh.h66h.kk0..",
          "..0h........k0..",
          "..0h........k0..",
        ],
      },
      E: {
        top: 4,
        rows: [
          ".....000000.....",
          "...00hhhhhh0....",
          "..0hhggggghhh0..",
          "..0hghhhhhhhh0..",
          "..0hhhhhhhhhh0..",
          "..0hhhhhhhhhh0..",
          "..0hhhhhh6..h0..",
          "..0khhhh6.......",
          "...0khhk........",
          "....0kk0........",
        ],
      },
      N: {
        top: 4,
        rows: [
          ".....000000.....",
          "...00hhhhhh00...",
          "..0hhggggghhh0..",
          "..0hghhkhhghh0..",
          "..0hhghkhhghk0..",
          "..0hhghhkhhhk0..",
          "..0hkhhhkhhkk0..",
          "..0hkhhkhhkkk0..",
          "..0khkhkhkkkk0..",
          "...00kkkkkk00...",
        ],
      },
    },
  },
  {
    id: "hair.part",
    slot: "hair",
    cost: 30,
    art: {
      S: {
        top: 4,
        rows: [
          ".....000000.....",
          "...00hhhkhh00...",
          "..0hgggkhhghh0..",
          "..0hghk6hhhgk0..",
          "..0hhk666hhhk0..",
          "..0hk66666hhk0..",
          "..0h........k0..",
        ],
      },
      E: {
        top: 4,
        rows: [
          ".....000000.....",
          "...00hhhhhh0....",
          "..0hhggghhhhh0..",
          "..0hghhkhhhhh0..",
          "..0hhghhkhhh60..",
          "..0hhghhk66660..",
          "..0khhh6........",
          "..0kkh6.........",
          "...0k...........",
        ],
      },
      N: {
        top: 4,
        rows: [
          ".....000000.....",
          "...00hhkhhh00...",
          "..0hggkhhghhh0..",
          "..0hghkhhhghh0..",
          "..0hghhkhhghk0..",
          "..0hhghkhhhhk0..",
          "..0hhghhkhkkk0..",
          "..06hkhhkhkk60..",
          "...0kk0kk0kk0...",
          "....00k66k00....",
        ],
      },
    },
  },
  {
    id: "hair.ponytail",
    slot: "hair",
    cost: 30,
    sway: { from: 13, S: [0, 0], E: [0, 0], N: [-1, 1] },
    art: {
      S: {
        top: 3,
        rows: [
          "..........000...",
          ".....000000hh0..",
          "...00hhhhhh0hh0.",
          "..0hhghghhhh0hk0",
          "..0hghghhhhhk0k0",
          "..0hhhh666hhk0k0",
          "..0h66666666k00.",
        ],
      },
      E: {
        top: 3,
        rows: [
          "..000...........",
          ".0hhh0000000....",
          "0hhk0hhhhhh0....",
          "0hk0hhghhghhh0..",
          "0hk0hghhghhhh0..",
          "0hk0hhhhhhh660..",
          "0hhk0hhhh66660..",
          ".0hk0kh6........",
          ".0hhk0h6........",
          "..0hk00.........",
          "...00...........",
        ],
      },
      N: {
        top: 3,
        rows: [
          "......0000......",
          ".....0hhgh0.....",
          "...00h7777h00...",
          "..0hh0hhgh0hh0..",
          "..0hh0hhgh0hk0..",
          "..0hh0hhgh0hk0..",
          "..0hh0hhgh0hk0..",
          "..0hh0hhhh0kk0..",
          "..060khhhk0k60..",
          "...0h0hhk0kk0...",
          "....00khk000....",
          "......0k0.......",
          ".......0........",
        ],
      },
    },
  },
  {
    id: "hair.twintails",
    slot: "hair",
    cost: 30,
    sway: { from: 12, pinch: true, S: [1, 0], E: [-1, 0], N: [1, 0] },
    art: {
      S: {
        top: 4,
        rows: [
          ".....000000.....",
          "...00hhhhhh00...",
          "000hhgghhghhh000",
          "0h7hghhhhhhhk7k0",
          "0hh0hhh66hhh0hk0",
          "0hh0h6....6k0hk0",
          "0hh0........0hk0",
          "0hh0........0hk0",
          "0hk0........0hk0",
          "0hk0........0kk0",
          ".0k0........0k0.",
          "..0..........0..",
        ],
      },
      E: {
        top: 4,
        rows: [
          ".....000000.....",
          "...00hhhhhh0....",
          "..0hhgghhhhhh0..",
          "..0hghhhhhhhh0..",
          "..0hh070hhhh60..",
          "..0h0hhh0h6660..",
          "..0k0hgh06......",
          "..000hgh0.......",
          "....0hgh0.......",
          "....0hhk0.......",
          "....0hhk0.......",
          ".....0k0........",
          "......0.........",
        ],
      },
      N: {
        top: 4,
        rows: [
          ".....000000.....",
          "...00hhkhhh00...",
          "000hhghkhghhh000",
          "0h7hghhkhhhhk7k0",
          "0hh0hhhkhhhh0hk0",
          "0hh0hhhkhhhk0hk0",
          "0hh0hhhkhhhk0hk0",
          "0hh0hhhkhhkk0hk0",
          "0hk00hhkhkk00hk0",
          "0hk0.00kk00.0kk0",
          ".0k0........0k0.",
          "..0..........0..",
        ],
      },
    },
  },
  {
    id: "hair.bun",
    slot: "hair",
    cost: 30,
    art: {
      S: {
        top: 1,
        rows: [
          "......0000......",
          ".....0hggh0.....",
          ".....0hhhk0.....",
          ".....007700.....",
          "...00hhhhhh00...",
          "..0hhghhhghhh0..",
          "..0hghhhhhhhk0..",
          "..0hhh6666hhk0..",
          "..0h66666666k0..",
        ],
      },
      E: {
        top: 1,
        rows: [
          "...0000.........",
          "..0hggh0........",
          "..0hhhk0000.....",
          "..007700hhh0....",
          "...00hhhhhhh0...",
          "..0hhghhhghhh0..",
          "..0hghhhhhhhh0..",
          "..0hhhhhhh6660..",
          "..0hhhhhh66660..",
          "..0khhh6........",
          "..0khh6.........",
          "...0k...........",
        ],
      },
      N: {
        top: 1,
        rows: [
          "......0000......",
          ".....0hggh0.....",
          ".....0hhhk0.....",
          ".....077770.....",
          "...00hhgghh00...",
          "..0hhghhhhghh0..",
          "..0hghhkkhhgh0..",
          "..0hghkhhkhhk0..",
          "..0hhhkhhkhhk0..",
          "..0hhkhhhhkkk0..",
          "..06hkhhhhkk60..",
          "...0kkhhhkkk0...",
          "....00k66k00....",
        ],
      },
    },
  },
  {
    id: "hair.twobuns",
    slot: "hair",
    cost: 30,
    full: true,
    art: {
      S: {
        top: 1,
        rows: [
          "..000......000..",
          ".0hgh0....0hgk0.",
          ".0hhk0....0hhk0.",
          ".07700000000770.",
          "..00hhhkhhhh00..",
          "..0hhghkhghhh0..",
          "..0hghhkhhhhk0..",
          "..0hhh6hh6hhk0..",
          "..0h66666666k0..",
        ],
      },
      E: {
        top: 1,
        rows: [
          "....000.........",
          "...0hgh0........",
          "...0hhk0........",
          "...077000000....",
          "...00hhhhhhh0...",
          "..0hhghhhghhh0..",
          "..0hghhkhhhhh0..",
          "..0hhhhkhh6h60..",
          "..0hhhkhh66660..",
          "..0khhh6........",
          "..0khh6.........",
          "...0k...........",
        ],
      },
      N: {
        top: 1,
        rows: [
          "..000......000..",
          ".0hgh0....0hgk0.",
          ".0hhk0....0hhk0.",
          ".07700000000770.",
          "..00hhhkhhhh00..",
          "..0hhghkhghhh0..",
          "..0hghhkhhghk0..",
          "..0hghhkhhhhk0..",
          "..0hhghkhhhkk0..",
          "..0hhhkhkhhkk0..",
          "..06hkhhkhkk60..",
          "...0kk0kk0kk0...",
          "....00k66k00....",
        ],
      },
    },
  },
  {
    id: "hair.braids",
    slot: "hair",
    cost: 30,
    sway: { from: 14, S: [-1, 1], E: [-1, 1], N: [-1, 1] },
    art: {
      S: {
        top: 4,
        rows: [
          ".....000000.....",
          "...00hhkhhh00...",
          "..0hhghkhghhh0..",
          "..0hghhkhhhhk0..",
          "..0hhh6666hhk0..",
          "..0h6......6k0..",
          "..0h........k0..",
          ".0hh........hk0.",
          ".0gk........hk0.",
          ".0kh0......0kh0.",
          ".0hg0......0hk0.",
          ".0770......0770.",
          ".0hk0......0hk0.",
          "..00........00..",
        ],
      },
      E: {
        top: 4,
        rows: [
          ".....000000.....",
          "...00hhhhhh0....",
          "..0hhgghhhhhh0..",
          "..0hghhkhhhhh0..",
          "..0hhghhkhhh60..",
          "..0hhghhk66660..",
          "..0khhhh6.......",
          "...0hhhk0.......",
          "....0hg0........",
          "....0kh0........",
          "....0hg0........",
          "....0770........",
          "....0hk0........",
          ".....00.........",
        ],
      },
      N: {
        top: 4,
        rows: [
          ".....000000.....",
          "...00hhkhhh00...",
          "..0hhghkhghhh0..",
          "..0hghhkhhghk0..",
          "..0hghhkhhhhk0..",
          "..0hhghkhhghk0..",
          "..0hhhkkkhhkk0..",
          ".0hhkk0660kkhk0.",
          ".0gk00....00hk0.",
          ".0kh0......0kh0.",
          ".0hg0......0hk0.",
          ".0770......0770.",
          ".0hk0......0hk0.",
          "..00........00..",
        ],
      },
    },
  },
  {
    id: "hair.bob",
    slot: "hair",
    cost: 40,
    art: {
      S: {
        top: 4,
        rows: [
          ".....000000.....",
          "...00hhhhhh00...",
          "..0hhgggghhhh0..",
          ".0hhghhhhhhhhk0.",
          ".0hghhhhhhhhhk0.",
          ".0hghh6hhh6hhk0.",
          ".0hh........hk0.",
          ".0hh........hk0.",
          ".0hhk......khk0.",
          ".0hhk......kkk0.",
          "..000......000..",
        ],
      },
      E: {
        top: 4,
        rows: [
          ".....000000.....",
          "...00hhhhhh0....",
          "..0hhgggghhhh0..",
          ".0hhghhhhhhhh0..",
          ".0hghhhhhhhhh0..",
          ".0hghhhhhh660...",
          ".0hhhhhh6.......",
          ".0hhhhhk........",
          ".0hhhhhk........",
          ".0khhhkk0.......",
          "..000000........",
        ],
      },
      N: {
        top: 4,
        rows: [
          ".....000000.....",
          "...00hhhhhh00...",
          "..0hhgggghhhh0..",
          ".0hhghhhkhhghk0.",
          ".0hghhghkhhghk0.",
          ".0hghhghkhhhhk0.",
          ".0hghkhhkhhkhk0.",
          ".0hhhkhhkhhkkk0.",
          ".0hhhkhhhkhkkk0.",
          ".0khkhkhkhkhkk0.",
          "..000000000000..",
        ],
      },
    },
  },
  {
    id: "hair.spiky",
    slot: "hair",
    cost: 40,
    full: true,
    art: {
      S: {
        top: 1,
        rows: [
          "....0...0...0...",
          "...0h0.0h0.0h0..",
          "..0hgh0hgh0hhk0.",
          ".0hghhhghhhhhk0.",
          ".00hghhghhhhk00.",
          "0hhhghhhhhhhhkk0",
          ".0hhh6hh6hh6hk0.",
          "..0h66666666k0..",
        ],
      },
      E: {
        top: 1,
        rows: [
          "..0...0...0.....",
          ".0h0.0h0.0h0....",
          ".0hgh0hgh0hhk0..",
          "0hghhhghhhhhhk0.",
          ".0hhghhghhhhh0..",
          "0hhhghhhhhhh60..",
          ".0hhhhhhh6h660..",
          "0hhhhhh6........",
          ".0khhhh6........",
          "..0khhh6........",
          "..0kkh6.........",
          "...0k...........",
        ],
      },
      N: {
        top: 1,
        rows: [
          "....0...0...0...",
          "...0h0.0h0.0h0..",
          "..0hgh0hgh0hhk0.",
          ".0hghhhghhhhhk0.",
          ".00hghhghhhhk00.",
          "0hhhghhhkhhhhkk0",
          ".0hhghhkhhghhk0.",
          "0hhghhhkhhhhhkk0",
          ".0hhkhhhkhhkkk0.",
          "..0khhkhhkkkk0..",
          "..06kkhhkhkk60..",
          "...0kk0kk0kk0...",
          "....00k66k00....",
        ],
      },
    },
  },
  {
    id: "hair.curly",
    slot: "hair",
    cost: 40,
    full: true,
    art: {
      S: {
        top: 2,
        rows: [
          "....00.00.00....",
          "..00hg0hg0hh00..",
          ".0hghhgghhghhk0.",
          ".0hhkhhhkhhhkk0.",
          "0hgghkhhghkhghk0",
          "0hhkhhkhhhkhhkk0",
          ".0hgh6hh6hh6hk0.",
          ".0hhk......hhk0.",
          "0hgh........hhk0",
          "0hhk........hkk0",
          ".0k0........0k0.",
        ],
      },
      E: {
        top: 2,
        rows: [
          "....00.00.0.....",
          "..00hg0hg0h00...",
          ".0hghhgghhghh0..",
          ".0hhkhhhkhhhk0..",
          "0hgghkhhghkhgh0.",
          "0hhkhhkhhkhh6h0.",
          "0hghhghhgh66660.",
          "0hhkhhkhh.......",
          "0hghhghk........",
          "0hhkhhk0........",
          ".0kk0kk0........",
        ],
      },
      N: {
        top: 2,
        rows: [
          "....00.00.00....",
          "..00hg0hg0hh00..",
          ".0hghhgghhghhk0.",
          ".0hhkhhhkhhhkk0.",
          "0hgghkhhghkhghk0",
          "0hhkhhkhhhkhhkk0",
          ".0hhghkhhghkhk0.",
          ".0hhkhhkhhkhkk0.",
          "0hghkhhghhkhgkk0",
          "0hhkhhkhhkhhkkk0",
          ".0kk0kk0kk0kk0..",
        ],
      },
    },
  },
  {
    id: "hair.long",
    slot: "hair",
    cost: 60,
    sway: { from: 15, S: [-1, 1], E: [-1, 0], N: [-1, 1] },
    art: {
      S: {
        top: 4,
        rows: [
          ".....000000.....",
          "...00hhhhhh00...",
          "..0hhgghhhhhh0..",
          "..0hghhhhhhhk0..",
          "..0hhhh66hhhk0..",
          "..0hh6....6hk0..",
          ".0hh........hk0.",
          ".0hh........hk0.",
          ".0hh........hk0.",
          ".0hhk......khk0.",
          ".0hgk......khk0.",
          ".0hgk......khk0.",
          ".0hhk......kkk0.",
          "..0k0......0k0..",
          "...0........0...",
        ],
      },
      E: {
        top: 4,
        rows: [
          ".....000000.....",
          "...00hhhhhh0....",
          "..0hhgghhhhhh0..",
          "..0hghhhhhhhh0..",
          "..0hhhhhhhhh60..",
          ".0hhhhhhhh6.....",
          ".0hhhhhhh.......",
          ".0hghhhhk.......",
          ".0hghhhhk.......",
          ".0hghhhkk.......",
          ".0hhghhk0.......",
          ".0hhhhhk0.......",
          ".0khhhk0........",
          "..0khk0.........",
          "...000..........",
        ],
      },
      N: {
        top: 4,
        rows: [
          ".....000000.....",
          "...00hhhhhh00...",
          "..0hhgghhhhhh0..",
          "..0hghhhkhhhh0..",
          "..0hhghhkhhgk0..",
          ".0hhghhhkhhghk0.",
          ".0hhghhkhhhghk0.",
          ".0hghhhkhhghhk0.",
          ".0hghhkhhhghkk0.",
          ".0hghhkhhkhhkk0.",
          ".0hhghkhhkhhkk0.",
          ".0hhghhkhkhkkk0.",
          ".0khkhhkhhkkkk0.",
          "..0khkk0khkk0...",
          "...0000.00000...",
        ],
      },
    },
  },
  {
    id: "acc.none",
    slot: "acc",
    cost: 0,
    art: {},
  },
  {
    id: "acc.scarf",
    slot: "acc",
    cost: 40,
    over: true,
    art: {
      S: {
        top: 13,
        rows: [
          "...0558558540...",
          "...0884884840...",
          "........0580....",
          "........0840....",
          "........0505....",
        ],
      },
      E: {
        top: 13,
        rows: [
          "...0558558540...",
          "..05884884840...",
          ".0580000000.....",
          ".0840...........",
          "0580............",
          "0840............",
          "0505............",
        ],
      },
      N: {
        top: 13,
        rows: [
          "...0558558540...",
          "...0884884840...",
          "....0580........",
          "....0840........",
          "....0505........",
        ],
      },
    },
  },
  {
    id: "acc.satchel",
    slot: "acc",
    cost: 40,
    art: {
      S: {
        top: 14,
        rows: [
          "....22..........",
          "......222.......",
          ".......0000000..",
          ".......0888880..",
          ".......0847480..",
          ".......0444440..",
          "........00000...",
        ],
      },
      E: {
        top: 14,
        rows: [
          "......22........",
          ".....2..........",
          "...0000000......",
          "...0888880......",
          "...0847480......",
          "...0444440......",
          "....00000.......",
        ],
      },
      N: {
        top: 14,
        rows: [
          "..........22....",
          ".......222......",
          "..0000000.......",
          "..0888880.......",
          "..0444440.......",
          "..0444440.......",
          "...00000........",
        ],
      },
    },
  },
  {
    id: "acc.apron",
    slot: "acc",
    cost: 40,
    art: {
      S: {
        top: 15,
        rows: [
          "......6..6......",
          ".....766669.....",
          ".....766669.....",
          ".....999999.....",
          ".....799969.....",
          ".....999999.....",
        ],
      },
      E: {
        top: 15,
        rows: [
          "........6.......",
          "........769.....",
          "........769.....",
          "....99999990....",
          "........7690....",
          "........9990....",
        ],
      },
      N: {
        top: 15,
        rows: [
          "......9..9......",
          ".......99.......",
          "......9..9......",
          ".....997799.....",
          "......7..7......",
          "......9..9......",
        ],
      },
    },
  },
  {
    id: "acc.shades",
    slot: "acc",
    cost: 40,
    over: true,
    art: {
      S: {
        top: 10,
        rows: [
          "..222222222222..",
          "...2712..2712...",
        ],
      },
      E: {
        top: 10,
        rows: [
          "...2222222222...",
          "........2712....",
        ],
      },
    },
  },
  {
    id: "acc.backpack",
    slot: "acc",
    cost: 50,
    held: ["N"],
    art: {
      S: {
        top: 14,
        rows: [
          "....22....22....",
          "......2..2......",
          "......2..2......",
          "......2..2......",
        ],
      },
      E: {
        top: 14,
        rows: [
          "..00000.........",
          ".055550.........",
          ".058850.........",
          ".057750.........",
          ".044440.........",
          "..00000.........",
        ],
      },
      N: {
        top: 14,
        rows: [
          "....00000000....",
          "....05555540....",
          "....05888840....",
          "....05877840....",
          "....05888840....",
          "....04444440....",
          ".....000000.....",
        ],
      },
    },
  },
  {
    id: "acc.camera",
    slot: "acc",
    cost: 60,
    held: ["S", "E", "N"],
    art: {
      S: {
        top: 14,
        rows: [
          ".....2....2.....",
          "......2..2......",
          ".....033370.....",
          ".....037530.....",
          ".....000000.....",
        ],
      },
      E: {
        top: 15,
        rows: [
          "........2.......",
          ".........03370..",
          ".........03370..",
          ".........00000..",
        ],
      },
      N: {
        top: 14,
        rows: [
          "......2222......",
        ],
      },
    },
  },
  {
    id: "acc.lantern",
    slot: "acc",
    cost: 60,
    held: ["S", "E", "N"],
    sway: { from: 0, S: [0, 0], E: [1, 0], N: [0, 0] },
    art: {
      S: {
        top: 17,
        rows: [
          "............00..",
          "...........0220.",
          "...........0000.",
          "...........0750.",
          "...........0570.",
          "...........0220.",
          "............00..",
        ],
      },
      E: {
        top: 17,
        rows: [
          "..........00....",
          ".........0220...",
          ".........0000...",
          ".........0750...",
          ".........0570...",
          ".........0220...",
          "..........00....",
        ],
      },
      N: {
        top: 17,
        rows: [
          "..00............",
          ".0220...........",
          ".0000...........",
          ".0750...........",
          ".0570...........",
          ".0220...........",
          "..00............",
        ],
      },
    },
  },
];

const PART_BY_ID = new Map(PARTS.map((p) => [p.id, p]));

/* ------------------------------------------------------------- tailoring */

/** dark → light; clothes shade by stepping along this, never by guessing */
const RAMP = "0123485967";
const step = (ink: string, by: number) =>
  RAMP[Math.max(1, Math.min(RAMP.length - 1, RAMP.indexOf(ink) + by))];

/** hair colours: [shadow, base, light]. Even the darkest stays two steps off
 *  the night ground, or a head of hair is a hole in the street */
export const HAIR_INKS = {
  dark: ["2", "3", "4"],
  ash: ["3", "4", "8"],
  slate: ["4", "8", "5"],
  gold: ["4", "5", "9"],
  silver: ["5", "9", "6"],
} as const;
export type HairInk = keyof typeof HAIR_INKS;
export const HAIR_INK_IDS = Object.keys(HAIR_INKS) as HairInk[];

export type FigureSpec = {
  outfit: OutfitId;
  hat: string;
  hair: string;
  acc: string;
  /** the ink of the cloth itself */
  cloth: string;
  /** the ink of the hat; omitted = cut from the same cloth */
  hatCloth?: string;
  hairInk?: HairInk;
};

/** does the drawing have any cloth in it to dye, or is it all fixed inks */
export const dyeable = (art: Part["art"]): boolean =>
  Object.values(art).some((p) => p.rows.some((r) => /[cts]/.test(r)));

/** the walk's legs in this outfit's trousers, and its shoes on the last row */
function dressLegs(rows: string[], outfit: Outfit): string[] {
  return rows.map((row, y) =>
    [...row]
      .map((ch, x) => {
        if (ch === "." || ch === "0") return ch;
        let from = x;
        let to = x;
        while (!".0".includes(row[from - 1])) from -= 1;
        while (!".0".includes(row[to + 1])) to += 1;
        const sole = /^0+$/.test(rows[y + 1].slice(from, to + 1));
        return (sole ? outfit.shoe : outfit.trouser)?.[ch] ?? ch;
      })
      .join(""),
  );
}

/** the walk's arms in this outfit's sleeves */
function dressArms(arms: Patch, outfit: Outfit): Patch | undefined {
  if (outfit.noArms) return undefined;
  return {
    top: arms.top,
    rows: arms.rows.map((row, y) =>
      [...row]
        .map((ch, x) => {
          const k = "bad".indexOf(ch);
          if (k < 0) return ch;
          const wrist = /[69]/.test((arms.rows[y + 1] ?? "").slice(Math.max(0, x - 1), x + 2));
          return (outfit.bands?.[arms.top + y] ?? (wrist ? outfit.cuff : undefined))?.[k] ?? ch;
        })
        .join(""),
    ),
  };
}

const slide = (row: string, by: number) =>
  by < 0 ? row.slice(-by) + ".".repeat(-by) : ".".repeat(by) + row.slice(0, row.length - by);

function swing(part: Part | undefined, dir: Dir, beat: Beat): Patch | undefined {
  const art = part?.art[dir];
  const sway = part?.sway;
  const by = sway && beat !== "i" ? sway[dir][beat === "a" ? 0 : 1] : 0;
  if (!art || !sway || !by) return art;
  const mid = FIGURE_W / 2;
  return {
    top: art.top,
    rows: art.rows.map((r, i) => {
      if (art.top + i < sway.from) return r;
      return sway.pinch && dir !== "E" ? slide(r.slice(0, mid), by) + slide(r.slice(mid), -by) : slide(r, by);
    }),
  };
}

function stamp(grid: string[][], patch: Patch | undefined) {
  if (!patch) return;
  patch.rows.forEach((row, i) => {
    const line = grid[patch.top + i];
    if (!line) return;
    for (let x = 0; x < line.length; x += 1) {
      const ch = row[x];
      if (ch === undefined || ch === ".") continue;
      line[x] = ch === "_" ? "." : ch;
    }
  });
}

/** one finished frame, legal inks only */
function drawFigure(spec: FigureSpec, dir: Dir, beat: Beat): string[] {
  const grid = Array.from({ length: FIGURE_H }, () => Array<string>(FIGURE_W).fill("."));
  const outfit: Outfit = OUTFITS[spec.outfit] ?? OUTFITS.coat;
  const hat = PART_BY_ID.get(spec.hat);
  const hair = PART_BY_ID.get(spec.hair);
  const acc = PART_BY_ID.get(spec.acc);
  const held = acc?.held?.includes(dir);

  stamp(grid, { top: 20, rows: dressLegs(LEGS[dir][beat], outfit) });
  stamp(grid, outfit.art[dir]);
  if (acc && !acc.over && !held) stamp(grid, swing(acc, dir, beat));
  stamp(grid, dressArms(ARMS[dir][beat], outfit));
  if (outfit.hem && beat !== "i") stamp(grid, { top: 20, rows: [outfit.hem[dir][beat]] });
  if (held) stamp(grid, swing(acc, dir, beat));

  // the head is composed on its own sheet so a hat can tuck hair away
  // without eating into the collar underneath
  const head = Array.from({ length: FIGURE_H }, () => Array<string>(FIGURE_W).fill("."));
  stamp(head, HEAD[dir]);
  stamp(head, swing(hair, dir, beat));
  const hatArt = hat?.art[dir];
  if (hat?.crown && hatArt) {
    for (let y = 0; y < hatArt.top + 4; y += 1) head[y].fill(".");
    if (hair?.full) {
      hatArt.rows.forEach((r, i) => {
        const y = hatArt.top + i;
        const left = r.search(/[^.]/);
        const right = r.replace(/\.+$/, "").length;
        for (let x = 0; x < FIGURE_W; x += 1) {
          if ((x < left || x >= right) && (y < 8 || x < 2 || x > 13)) head[y][x] = ".";
        }
      });
    }
  }
  const hatCloth = spec.hatCloth ?? spec.cloth;
  const felt: Record<string, string> = { c: hatCloth, t: step(hatCloth, 1), s: step(hatCloth, -1) };
  stamp(head, hatArt && { top: hatArt.top, rows: hatArt.rows.map((r) => r.replace(/[cts]/g, (ch) => felt[ch])) });
  stamp(grid, { top: 0, rows: head.map((r) => r.join("")) });
  if (acc?.over) stamp(grid, swing(acc, dir, beat));

  const [hk, hh, hg] = HAIR_INKS[spec.hairInk ?? "dark"] ?? HAIR_INKS.dark;
  const cloth: Record<string, string> = { c: spec.cloth, t: step(spec.cloth, 1), s: step(spec.cloth, -1) };
  const [sb, sa, sd] = (outfit.sleeve ?? ["t", "c", "s"]).map((ch) => cloth[ch] ?? ch);
  const inks: Record<string, string> = { ...cloth, b: sb, a: sa, d: sd, h: hh, g: hg, k: hk };
  const rows = grid.map((r) => r.map((ch) => inks[ch] ?? ch).join(""));
  if (beat === "i") return rows;
  // a stride lowers the body: everything above the hips drops one pixel
  return [".".repeat(FIGURE_W), ...rows.slice(0, FOLD_ROW), ...rows.slice(FOLD_ROW + 1)];
}

const DIRS: Dir[] = ["S", "E", "N"];
const BEATS: Beat[] = ["i", "a", "b"];

/** all nine frames of one person: <name>_<dir>_<beat> */
export function drawCast(name: string, spec: FigureSpec): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const dir of DIRS) {
    for (const beat of BEATS) out[`${name}_${dir}_${beat}`] = drawFigure(spec, dir, beat);
  }
  return out;
}
