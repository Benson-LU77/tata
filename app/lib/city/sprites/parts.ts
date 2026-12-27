/**
 * The wardrobe — every person in the city, you included, is dressed from
 * this file. A figure is a 16×24 canvas built up in layers:
 *
 *   legs → outfit → satchel/apron → arms → head → hair → hat → scarf
 *
 * Legs and arms carry the walk; everything else is one drawing per
 * direction. Rows 0-3 are headroom for hats, 4-13 the head, 14-20 the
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

export type Dir = "S" | "E" | "N";
export type Beat = "i" | "a" | "b";
export type PartSlot = "hat" | "hair" | "acc";

export type Patch = { top: number; rows: string[] };

export type Part = {
  id: string;
  slot: PartSlot;
  name: string;
  line: string;
  /** Watts to unlock; 0 = yours from the start */
  cost: number;
  art: Partial<Record<Dir, Patch>>;
  /** the hat covers the crown: hair above its brim is tucked away */
  crown?: boolean;
  /** drawn last, over chin and hair (scarves) */
  over?: boolean;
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

/** what shows under a hem that reaches the ground */
const FEET: Record<Dir, Record<Beat, string[]>> = {
  S: {
    i: ["....03300330...."],
    a: ["....08300000...."],
    b: ["....00000830...."],
  },
  N: {
    i: ["....03300330...."],
    a: ["....03300000...."],
    b: ["....00000330...."],
  },
  E: {
    i: [".....0338300...."],
    a: ["...0330..0380..."],
    b: ["...0380..0330..."],
  },
};

/* ------------------------------------------------------------- outfits */

export type OutfitId = "coat" | "dress" | "robe" | "overalls" | "uniform" | "smock";

type Outfit = {
  art: Record<Dir, Patch>;
  /** sleeves in their own cloth; omitted = same as the coat */
  sleeve?: [light: string, base: string, shade: string];
  /** the hem hides the legs — only feet show */
  long?: boolean;
};

const OUTFITS: Record<OutfitId, Outfit> = {
  /* open collar, one row of buttons */
  coat: {
    art: {
      S: {
        top: 14,
        rows: [
          "...0tt7557cs0...",
          "....0ct75cs0....",
          "....0ttc7cs0....",
          "....0tcc0cs0....",
          "....0tcc7cs0....",
          "....0tcc0cs0....",
          "....0ssssss0....",
        ],
      },
      E: {
        top: 14,
        rows: [
          "....0ttcc60.....",
          "....0tcccc0.....",
          "....0tccccs0....",
          "....0tccccs0....",
          "....0tccccs0....",
          "....0ccccss0....",
          "....0ssssss0....",
        ],
      },
      N: {
        top: 14,
        rows: [
          "...0tttccccs0...",
          "....0ttcccs0....",
          "....0tccccs0....",
          "....0ssssss0....",
          "....0tcsccs0....",
          "....0tcsccs0....",
          "....0ssssss0....",
        ],
      },
    },
  },
  /* fitted bodice, sash, a skirt with folds */
  dress: {
    long: true,
    art: {
      S: {
        top: 14,
        rows: [
          "...0tt7557cs0...",
          "....0ttcccs0....",
          "....0tccccs0....",
          "....07777760....",
          "....0ttcccs0....",
          "...0ttcsccss0...",
          "...0tcccscsc0...",
          "..0ttcsccscss0..",
          "..077767767660..",
        ],
      },
      E: {
        top: 14,
        rows: [
          "....0ttcc70.....",
          "....0tcccc0.....",
          "....0tcccs0.....",
          "....0777760.....",
          "....0tcccs0.....",
          "...0ttcscss0....",
          "...0tccsccs0....",
          "..0ttcsccscs0...",
          "..07776776660...",
        ],
      },
      N: {
        top: 14,
        rows: [
          "...0tttccccs0...",
          "....0ttcccs0....",
          "....0tccccs0....",
          "....07766760....",
          "....0t7667s0....",
          "...0ttc67css0...",
          "...0tcccscsc0...",
          "..0ttcsccscss0..",
          "..077767767660..",
        ],
      },
    },
  },
  /* a long star-watcher's robe, pale border down the front */
  robe: {
    long: true,
    art: {
      S: {
        top: 14,
        rows: [
          "...0tt5885cs0...",
          "....0tc55cs0....",
          "....0tc55cs0....",
          "....05555550....",
          "....0tc55cs0....",
          "....0tc55cs0....",
          "...0ttc55css0...",
          "...0tcc55ccs0...",
          "...0555555550...",
        ],
      },
      E: {
        top: 14,
        rows: [
          "....0ttcc50.....",
          "....0tccc50.....",
          "....0tccc50.....",
          "....0555550.....",
          "....0tcccc50....",
          "....0tcccs50....",
          "...0ttcccs50....",
          "...0tccccs50....",
          "...055555550....",
        ],
      },
      N: {
        top: 14,
        rows: [
          "...0tttccccs0...",
          "....0ttcccs0....",
          "....0tccccs0....",
          "....05555550....",
          "....0tcsccs0....",
          "....0tcsccs0....",
          "...0ttcsccss0...",
          "...0tccsccss0...",
          "...0555555550...",
        ],
      },
    },
  },
  /* bib and brace over a pale work shirt */
  overalls: {
    sleeve: ["6", "9", "5"],
    art: {
      S: {
        top: 14,
        rows: [
          "...069t55t950...",
          "....09t99t50....",
          "....0tttccs0....",
          "....0tc77cs0....",
          "....0tcccss0....",
          "....0tcssss0....",
          "....0tcssss0....",
        ],
      },
      E: {
        top: 14,
        rows: [
          "....069t960.....",
          "....09tt9c0.....",
          "....0ttcccs0....",
          "....0tccccs0....",
          "....0tccccs0....",
          "....0tcccss0....",
          "....0tcccss0....",
        ],
      },
      N: {
        top: 14,
        rows: [
          "...069tcct950...",
          "....099tc950....",
          "....0ttcccs0....",
          "....0tccccs0....",
          "....0tcccss0....",
          "....0tcssss0....",
          "....0tcssss0....",
        ],
      },
    },
  },
  /* stationmaster's tunic: epaulettes, two rows of brass, a belt */
  uniform: {
    art: {
      S: {
        top: 14,
        rows: [
          "...077c55c760...",
          "....0t7cc7s0....",
          "....0tccccs0....",
          "....0t7cc7s0....",
          "....02266220....",
          "....0t7cc7s0....",
          "....0ssssss0....",
        ],
      },
      E: {
        top: 14,
        rows: [
          "....0777c60.....",
          "....0tccc70.....",
          "....0tccccs0....",
          "....0tccc7s0....",
          "....02222260....",
          "....0tccc7s0....",
          "....0ssssss0....",
        ],
      },
      N: {
        top: 14,
        rows: [
          "...077cccc760...",
          "....0ttcccs0....",
          "....0tccccs0....",
          "....0tccccs0....",
          "....02222220....",
          "....0tcsccs0....",
          "....0ssssss0....",
        ],
      },
    },
  },
  /* shirt sleeves and a waistcoat */
  smock: {
    sleeve: ["7", "6", "9"],
    art: {
      S: {
        top: 14,
        rows: [
          "...077t55c690...",
          "....0tt77cs0....",
          "....0ttc7cs0....",
          "....0tcc6cs0....",
          "....0tccscs0....",
          "....0s6ss6s0....",
          "....03320330....",
        ],
      },
      E: {
        top: 14,
        rows: [
          "....077cc70.....",
          "....0tccc70.....",
          "....0tccccs0....",
          "....0tccccs0....",
          "....0tccccs0....",
          "....0ssssss0....",
          "....03333320....",
        ],
      },
      N: {
        top: 14,
        rows: [
          "...077tccc690...",
          "....0ttcccs0....",
          "....0tccccs0....",
          "....0ts66ss0....",
          "....0tccccs0....",
          "....0ssssss0....",
          "....03333320....",
        ],
      },
    },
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
        "......bad0......",
        "......bad0......",
        "......bad0......",
        "......6690......",
        ".......00.......",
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
    name: "Bare head",
    line: "The stars can see you thinking.",
    cost: 0,
    art: {},
  },
  {
    id: "hat.tophat",
    slot: "hat",
    name: "Top hat",
    line: "The classic. The city knew you by it.",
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
    name: "Beanie",
    line: "Space is cold. Ears first.",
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
    name: "Field cap",
    line: "Brim forward. Deadlines behind.",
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
    id: "hat.hood",
    slot: "hat",
    name: "Hood",
    line: "For nights that ask for fewer edges.",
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
    id: "hair.short",
    slot: "hair",
    name: "Short crop",
    line: "Low maintenance. High output.",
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
          "..0hghhhhhhhh0..",
          "..0hhhhhhhhhk0..",
          "..0hhhhhhhhhk0..",
          "..0hhhhhhhhkk0..",
          "..06hhhhhhkk60..",
          "...0khkhkhkk0...",
          "....00k66k00....",
        ],
      },
    },
  },
  {
    id: "hair.fringe",
    slot: "hair",
    name: "Fringe",
    line: "A line of night over the eyes.",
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
          "..0hghhhhhhhh0..",
          "..0hhhhhhhhhh0..",
          "..0hhhhhhhhhk0..",
          "..0hhhhhhhhkk0..",
          "..0hhhhhhhhkk0..",
          "..0khhhhhhkkk0..",
          "...00kkkkkk00...",
        ],
      },
    },
  },
  {
    id: "hair.bob",
    slot: "hair",
    name: "Bob",
    line: "Frames the face; the face frames the city.",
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
          ".0hhghhhhhhhhk0.",
          ".0hghhhhhhhhhk0.",
          ".0hghhhhhhhhhk0.",
          ".0hhhhhhhhhhhk0.",
          ".0hhhhhhhhhhkk0.",
          ".0hhhhhhhhhhkk0.",
          ".0khkhhkhhkhkk0.",
          "..000000000000..",
        ],
      },
    },
  },
  {
    id: "hair.long",
    slot: "hair",
    name: "Long",
    line: "It remembers every gust you walked through.",
    cost: 60,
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
          "..0hghhhhhhhh0..",
          "..0hhhhhhhhhk0..",
          ".0hhhhhhhhhhhk0.",
          ".0hhhhhhhhhhhk0.",
          ".0hghhhghhhhhk0.",
          ".0hghhhghhhhkk0.",
          ".0hghhhghhhhkk0.",
          ".0hhhghhhhhhkk0.",
          ".0hhhghhhhhhkk0.",
          ".0khhhhkhhhkkk0.",
          "..0khhk0khhkk0..",
          "...0000.00000...",
        ],
      },
    },
  },
  {
    id: "hair.ponytail",
    slot: "hair",
    name: "Ponytail",
    line: "Practical in zero wind. Still swings.",
    cost: 30,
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
    name: "Twin tails",
    line: "Twice the silhouette.",
    cost: 30,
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
    name: "Bun",
    line: "All the thinking, tied up neatly.",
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
          "...00hhhhhh00...",
          "..0hhghhhghhh0..",
          "..0hghhhhhhhh0..",
          "..0hhhhhhhhhk0..",
          "..0hhhhhhhhhk0..",
          "..0hhhhhhhhkk0..",
          "..06khhhhhkk60..",
          "...0kkhhhkkk0...",
          "....00k66k00....",
        ],
      },
    },
  },
  {
    id: "hat.strawhat",
    slot: "hat",
    name: "Straw hat",
    line: "Grown for sun this island doesn't have.",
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
    id: "hat.toque",
    slot: "hat",
    name: "Baker's toque",
    line: "Rises like good dough.",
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
    name: "Goggles",
    line: "For welding. For style. Mostly style.",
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
        rows: ["..022222222220..", "..033333333330.."],
      },
    },
  },
  {
    id: "acc.satchel",
    slot: "acc",
    name: "Satchel",
    line: "Letters in, letters out.",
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
    name: "Apron",
    line: "Soil is proof of work.",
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
    id: "acc.none",
    slot: "acc",
    name: "Nothing extra",
    line: "You, undecorated.",
    cost: 0,
    art: {},
  },
  {
    id: "acc.scarf",
    slot: "acc",
    name: "Scarf",
    line: "One loop for warmth, one for style.",
    cost: 40,
    over: true,
    art: {
      S: {
        top: 13,
        rows: [
          "...0558558540...",
          "...0884884840...",
          "....000558000...",
          "......0580......",
          "......0840......",
          "......0580......",
          "......0840......",
          "......0505......",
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
          "....0005580.....",
          ".......0580.....",
          ".......0840.....",
          ".......0580.....",
          ".......0840.....",
          ".......0505.....",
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
  silver: ["5", "9", "6"],
} as const;
export type HairInk = keyof typeof HAIR_INKS;

export type FigureSpec = {
  outfit: OutfitId;
  hat: string;
  hair: string;
  acc: string;
  /** the ink of the cloth itself */
  cloth: string;
  hairInk?: HairInk;
};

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
  const outfit = OUTFITS[spec.outfit];
  const hat = PART_BY_ID.get(spec.hat);
  const hair = PART_BY_ID.get(spec.hair);
  const acc = PART_BY_ID.get(spec.acc);

  if (outfit.long) stamp(grid, { top: 23, rows: FEET[dir][beat] });
  else stamp(grid, { top: 20, rows: LEGS[dir][beat] });
  stamp(grid, outfit.art[dir]);
  if (acc && !acc.over) stamp(grid, acc.art[dir]);
  stamp(grid, ARMS[dir][beat]);

  // the head is composed on its own sheet so a hat can tuck hair away
  // without eating into the collar underneath
  const head = Array.from({ length: FIGURE_H }, () => Array<string>(FIGURE_W).fill("."));
  stamp(head, HEAD[dir]);
  stamp(head, hair?.art[dir]);
  const hatArt = hat?.art[dir];
  if (hat?.crown && hatArt) {
    for (let y = 0; y < hatArt.top + 4; y += 1) head[y].fill(".");
  }
  stamp(head, hatArt);
  stamp(grid, { top: 0, rows: head.map((r) => r.join("")) });
  if (acc?.over) stamp(grid, acc.art[dir]);

  const [sb, sa, sd] = outfit.sleeve ?? [
    step(spec.cloth, 1),
    spec.cloth,
    step(spec.cloth, -1),
  ];
  const [hk, hh, hg] = HAIR_INKS[spec.hairInk ?? "dark"];
  const inks: Record<string, string> = {
    c: spec.cloth,
    t: step(spec.cloth, 1),
    s: step(spec.cloth, -1),
    b: sb,
    a: sa,
    d: sd,
    h: hh,
    g: hg,
    k: hk,
  };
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
