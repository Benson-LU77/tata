/**
 * Your cat. The street cat's own frames two steps paler, so it stands out from
 * the road and from the strays, with a collar and an amber bell from the first
 * evening on. What you put round its neck goes over that; the bell stays.
 */

import { SPRITES } from "./data";
import { PET_THINGS_PX } from "./petthings";

export type PetWear = "collar" | "bow" | "scarf";
export const PET_WEARS: PetWear[] = ["collar", "bow", "scarf"];

type Patch = [row: number, col: number, ink: string];

/** two steps up the ten greys; the outline, the eyes and a lash stay put */
const PALER: Record<string, string> = { "2": "4", "3": "8", "4": "5", "8": "9", "5": "9", "9": "6" };
export const pale = (rows: string[]): string[] => rows.map((r) => r.replace(/[234859]/g, (ch) => PALER[ch]));

/** the neck is in the same place in every frame of a view. 'e'-'h' is the bell */
const WORN: Record<PetWear, { S: Patch[]; E: Patch[]; sat: Patch[]; N: Patch[]; curl: Patch[]; window: Patch[] }> = {
  collar: {
    S: [[9, 3, "07777770"], [10, 4, "88fh88"], [11, 6, "ee"]],
    E: [[6, 12, "7"], [7, 11, "77"], [8, 11, "7f"], [9, 12, "e"]],
    sat: [[7, 7, "77777"], [8, 11, "f"], [9, 11, "e"]],
    N: [[8, 4, "777777"]],
    curl: [[8, 9, "77fe7"]],
    window: [[4, 1, "7fe7"]],
  },
  bow: {
    S: [[9, 2, "0770000770"], [10, 2, "0777557770"], [11, 2, "0770fh0770"], [12, 3, "00.ee.00"]],
    E: [[6, 11, "77.77"], [7, 11, "77577"], [8, 11, "77f77"], [9, 13, "e"]],
    sat: [[7, 9, "77.77"], [8, 9, "77577"], [9, 9, "77f77"], [10, 11, "e"]],
    N: [[8, 4, "777777"]],
    curl: [[7, 9, "77.77"], [8, 9, "77f77"]],
    window: [[4, 1, "7fe7"]],
  },
  scarf: {
    S: [[9, 2, "0333333330"], [10, 2, "0939393930"], [11, 6, "fh0330"], [12, 6, "ee0990"]],
    E: [[5, 11, "3"], [6, 11, "339"], [7, 10, "3393"], [8, 10, "30f"], [9, 12, "e"]],
    sat: [[6, 6, "333333"], [7, 6, "393393"], [8, 6, "330..f"], [9, 11, "e"]],
    N: [[7, 3, "3333333"], [8, 4, "939393"]],
    curl: [[8, 7, "39393fe"]],
    window: [[4, 1, "3fe3"]],
  },
};

/** drawn over, keeping the outline when `inside` */
const over = (rows: string[], patches: Patch[], inside = false): string[] => {
  const out = rows.map((r) => [...r]);
  for (const [y, x, ink] of patches)
    [...ink].forEach((ch, i) => {
      const was = out[y]?.[x + i];
      if (ch !== "." && was !== undefined && !(inside && (was === "0" || was === "."))) out[y][x + i] = ch;
    });
  return out.map((r) => r.join(""));
};

/** set into a drawing: only what falls in the opening shows */
const within = (rows: string[], art: string[], at: { x: number; y: number }, open: { x0: number; x1: number; y0: number; y1: number }) =>
  rows.map((row, y) =>
    [...row].map((ch, x) => {
      const ink = art[y - at.y]?.[x - at.x];
      return ink && ink !== "." && x >= open.x0 && x < open.x1 && y >= open.y0 && y < open.y1 ? ink : ch;
    }).join(""),
  );

/** eyes shut: a lid where the upper pixel was, a lash below */
const SHUT: Patch[] = [[5, 2, "555555555"], [6, 2, "5115555115"]];

/** it does not know you yet: the tail stays down */
const shy = (rows: string[]): string[] =>
  over(rows.map((r, y) => (y < 5 ? "....." + r.slice(5) : r)), [
    [5, 0, "..000"], [6, 0, ".04444"], [7, 0, "04400"], [8, 0, "0430"], [9, 0, ".00"],
  ]);

export function composePet(wear: PetWear = "collar", close = 1): Record<string, string[]> {
  const worn = WORN[wear];
  const out: Record<string, string[]> = {};
  for (const f of ["i", "f", "a", "b", "p"]) {
    out[`pet_S_${f}`] = over(pale(SPRITES[`cat_S_${f}`]), worn.S);
    const side = SPRITES[`cat_E_${f}`];
    const walk = f !== "i" && f !== "f";
    const e = pale(walk && close === 0 ? shy(side) : side);
    out[`pet_E_${f}`] = over(e, walk ? worn.E : worn.sat);
    const back = SPRITES[`cat_N_${f}`];
    if (back) out[`pet_N_${f}`] = over(pale(back), worn.N, true);
  }
  out.pet_S_shut = over(out.pet_S_i, SHUT);
  // a paw out to the yarn, and both of them up on the post
  out.pet_E_bat = over(out.pet_E_i, [[9, 12, ".000."], [10, 11, "05660"], [11, 12, "000"]]);
  const reach = ["....00..00.....", "...0660.0660...", "...0550.0550...", "...0550.0550..."];
  out.pet_N_claw = [...reach, ...over(out.pet_N_i, [[0, 4, "550.055"]])];
  out.pet_curl = over(pale(PET_THINGS_PX.pet_curl), worn.curl);
  // against a lit window it is the dark cat that shows
  out.pet_window = over(PET_THINGS_PX.pet_window, worn.window);
  const box = PET_THINGS_PX.orn_petbox;
  const boxed = { x0: 0, x1: 28, y0: 0, y1: 10 };
  out.orn_petbox_in = within(box, out.pet_S_i, { x: 7, y: 0 }, boxed);
  out.orn_petbox_z = within(box, out.pet_curl, { x: 5, y: 2 }, boxed);
  const house = PET_THINGS_PX.orn_pethouse;
  const door = { x0: 10, x1: 22, y0: 17, y1: 28 };
  out.orn_pethouse_in = within(house, out.pet_S_i, { x: 9, y: 17 }, door);
  out.orn_pethouse_z = within(house, out.pet_S_shut, { x: 9, y: 17 }, door);
  return out;
}
