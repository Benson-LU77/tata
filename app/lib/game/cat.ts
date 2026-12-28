/**
 * Your own cat, on paper: how well it knows you, what it is called, and what
 * you have bought it. It is there from the first evening and costs nothing.
 *
 * It only ever comes closer. A day you wrote, or stroked it, is one more day
 * together, once a day at most; a day you did neither is not a day less.
 *
 * Pure module: callers pass today's date.
 */

import type { Bond, Bonds } from "./bonds";
import type { Closeness } from "../city/pet";
import { PET_WEARS, type PetWear } from "../city/sprites/pet";

/** kept among the bonds, where two devices already agree on the larger count */
export const PET_KEY = "pet:0";

/** sizing you up, thinks you will do, glued to you, has claimed you */
export const CLOSE_AT = [0, 5, 15, 30] as const;
/** somebody who has written here for a year starts out as no stranger, and
 *  still has the rest to look forward to */
export const HEAD_START = CLOSE_AT[1];

export const closenessOf = (days: number): Closeness =>
  (days >= CLOSE_AT[3] ? 3 : days >= CLOSE_AT[2] ? 2 : days >= CLOSE_AT[1] ? 1 : 0);

/** how well it knows you now, if that is better than it did a moment ago. A
 *  count that was not there before is a save arriving, not a cat coming closer */
export function cameCloser(before: number | undefined, now: number | undefined): Closeness | null {
  if (before === undefined || now === undefined) return null;
  return closenessOf(now) > closenessOf(before) ? closenessOf(now) : null;
}

/** the days it has had with you, brought up to date. `written` is every day
 *  with a page. Gives back the same bonds when there is nothing to add */
export function petDays(bonds: Bonds, written: Iterable<string>, today: string, stroked: boolean): Bonds {
  const had = bonds[PET_KEY];
  const days = new Set([...written].filter((d) => d && d <= today));
  if (stroked) days.add(today);
  const fresh = [...days].filter((d) => !had || d > had.last);
  if (fresh.length === 0) return bonds;
  const last = fresh.reduce((a, d) => (d > a ? d : a));
  const before = fresh.filter((d) => d !== today).length;
  const next: Bond = had
    ? { ...had, n: had.n + fresh.length, last }
    : { n: Math.max(1, Math.min(HEAD_START, before) + (days.has(today) ? 1 : 0)), met: today, last: today };
  return { ...bonds, [PET_KEY]: next };
}

/** eight characters across, a letter being half of one */
export const PET_NAME_WIDTH = 16;
const WIDE = /[\u1100-\u115f\u2e80-\ua4d0\uac00-\ud7a3\uf900-\ufaff\ufe30-\ufe6f\uff00-\uff60\uffe0-\uffe6]|\p{Extended_Pictographic}/u;
const widthOf = (ch: string) => (WIDE.test(ch) ? 2 : 1);

/** a name as it is kept: one line, single spaces, cut to fit its tag */
export function petName(typed: string): string {
  const line = typed.replace(/[\p{Cc}\p{Cf}\s]+/gu, " ").trim();
  let out = "";
  let wide = 0;
  for (const ch of line) {
    wide += widthOf(ch);
    if (wide > PET_NAME_WIDTH) break;
    out += ch;
  }
  return out.trim();
}

/* ---------- what it can have ---------- */

export type PetGood = { id: string; watts: number; wear?: PetWear };
export const PET_GOODS: PetGood[] = [
  { id: "cat.bow", watts: 50, wear: "bow" },
  { id: "cat.scarf", watts: 60, wear: "scarf" },
  { id: "cat.yarn", watts: 45 },
  { id: "cat.post", watts: 80 },
  { id: "cat.house", watts: 150 },
];

/** its things as they stand tonight. The collar and its bell come with the cat;
 *  anything else it wears has to be its own, and what you put away is away:
 *  without the house, the box is back */
export function petThings(state: { owned: string[]; stashed?: string[]; petWear?: string }) {
  const out = (id: string) => state.owned.includes(id) && !(state.stashed ?? []).includes(id);
  const wear = PET_WEARS.find((w) => w === state.petWear) ?? "collar";
  return {
    wear: state.owned.includes(`cat.${wear}`) ? wear : ("collar" as PetWear),
    yarn: out("cat.yarn"),
    post: out("cat.post"),
    house: out("cat.house"),
  };
}
