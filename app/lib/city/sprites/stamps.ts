/**
 * Pixel stamps — Tata's own picture language for the notebook.
 * `::cat::` (or `::貓::`) in a note renders as a small pixel drawing in
 * the editor; the vault only ever stores the plain text, so Obsidian
 * stays clean and readable. Same ASCII dialect as every sprite.
 *
 * One rule the city does not have: a stamp is read on paper, so its ink must
 * stay in steps 0–4. Steps 5 and up fall below 3:1 against the page and the
 * drawing quietly disappears.
 */

const DRAWN: Record<string, string[]> = {
  heart: [
    ".22.22.",
    "2442442",
    "2444442",
    ".24442.",
    "..242..",
    "...2...",
  ],
  star: [
    "...1...",
    "..111..",
    "1111111",
    ".11111.",
    "..1.1..",
    ".1...1.",
  ],
  moon: [
    "..111..",
    ".11....",
    "111....",
    "111....",
    ".11....",
    "..111..",
  ],
  sun: [
    "1..1..1",
    ".11111.",
    ".14441.",
    "1144411",
    ".14441.",
    ".11111.",
    "1..1..1",
  ],
  book: [
    "1111111",
    "1444441",
    "1414141",
    "1414141",
    "1444441",
    "1111111",
  ],
  dumbbell: [
    "22...22",
    "2244422",
    "2244422",
    "22...22",
  ],
  pen: [
    "....11",
    "...114",
    "..114.",
    ".114..",
    "4140..",
    "44....",
  ],
  check: [
    ".....1",
    "....11",
    "1..11.",
    "11111.",
    ".111..",
    "..1...",
  ],
};

/*
 * Six residents of the city, redrawn small. They sit inside a line of
 * writing, so they keep to nine rows or so; the city's own drawings are
 * twice that and would push the lines apart. Each is outlined in the bottom
 * steps, which read as ink on paper as readily as shadow at night.
 */
const TOWNSFOLK: Record<string, string[]> = {
  cat: [
    ".0...0..",
    ".00.00..",
    ".044440.",
    "04747400",
    ".044440.",
    ".044440.",
    "04554400",
    "04554040",
    ".000000.",
  ],
  dog: [
    ".00.00..",
    "0550550.",
    "05555550",
    "05715750",
    ".055550.",
    ".011110.",
    ".055550.",
    ".05..50.",
    ".00..00.",
  ],
  ship: [
    "....0000....",
    "..00577500..",
    "005777177500",
    "..00577500..",
    "....0000....",
  ],
  tree: [
    "......000......",
    "....0044400....",
    "...004455400...",
    "..00445565400..",
    ".0044556655400.",
    "004445566554400",
    "044455666554440",
    "044455665544440",
    "004444555444400",
    ".0044444444400.",
    "..00444444400..",
    "...004434400...",
    ".....00300.....",
    ".....04430.....",
    ".....04430.....",
    ".....04430.....",
    "....0044300....",
    "...111111111...",
  ],
  bell: [
    "..000..",
    ".05550.",
    ".05550.",
    ".05550.",
    "..050..",
    "...5...",
    ".......",
  ],
  boat: [
    "....4....",
    "....4....",
    "..44444..",
    ".3333333.",
    "..33333..",
    ".........",
  ],
};

/** canonical stamp id → sprite rows */
export const STAMPS: Record<string, string[]> = {
  ...TOWNSFOLK,
  ...DRAWN,
};

/** aliases — both languages land on the same drawing */
export const STAMP_ALIAS: Record<string, string> = {
  "貓": "cat",
  "狗": "dog",
  "船": "ship",
  "飛船": "ship",
  "樹": "tree",
  "鐘": "bell",
  "小船": "boat",
  "心": "heart",
  "愛": "heart",
  "星": "star",
  "星星": "star",
  "月": "moon",
  "月亮": "moon",
  "太陽": "sun",
  "日": "sun",
  "書": "book",
  "啞鈴": "dumbbell",
  "健身": "dumbbell",
  "筆": "pen",
  "勾": "check",
  "完成": "check",
};

export function stampRows(name: string): string[] | null {
  return STAMPS[name] ?? STAMPS[STAMP_ALIAS[name]] ?? null;
}

/** the ::picker speaks ONE language — every alias still types fine */
export function stampMenu(lang?: "en" | "zh"): { insert: string; id: string }[] {
  const out: { insert: string; id: string }[] = [];
  if (lang === "zh") {
    const covered = new Set<string>();
    for (const [alias, id] of Object.entries(STAMP_ALIAS)) {
      if (!/[\u2e80-\u9fff]/.test(alias) || covered.has(id)) continue;
      covered.add(id);
      out.push({ insert: alias, id }); // one row per stamp — every alias still types
    }
    for (const id of Object.keys(STAMPS)) if (!covered.has(id)) out.push({ insert: id, id });
  } else {
    for (const id of Object.keys(STAMPS)) out.push({ insert: id, id });
  }
  return out;
}
