/**
 * Where your cat sleeps, in the round: the box, and the little house that
 * takes its place. Their fronts are turned to the corner the city is first
 * seen from. The cat is set inside, so the walls hide what they would hide.
 */

import { type Face, type Paint, type View, CE, PX, box, drawRound, papered } from "./round";

export type NestArt = "orn_petbox" | "orn_pethouse";
/** which way the front is */
export const NEST_WAY = Math.PI / 4;
/** half as wide and half as deep as it is, for whoever walks by */
export const NEST_SIZE: Record<NestArt, { hw: number; hd: number }> = {
  orn_petbox: { hw: 0.7, hd: 0.42 },
  orn_pethouse: { hw: 0.95, hd: 0.72 },
};

const plain = (ch: string): Paint => () => ch;
/** the far sides of an open box, which show from above, and its floor */
const hollow = (w: number, h: number, d: number, z: number, wall: Paint, floor: Paint): Face[] => [
  { o: [-w / 2, 0, z - d / 2], a: [w, 0, 0], b: [0, h, 0], paint: wall },
  { o: [w / 2, 0, z + d / 2], a: [-w, 0, 0], b: [0, h, 0], paint: wall },
  { o: [-w / 2, 0, z + d / 2], a: [0, 0, -d], b: [0, h, 0], paint: wall },
  { o: [w / 2, 0, z - d / 2], a: [0, 0, d], b: [0, h, 0], paint: wall },
  { o: [-w / 2, 0.03, z + d / 2], a: [w, 0, 0], b: [0, 0, -d], paint: floor },
];

/* ---------- the box ---------- */

const CARD = [
  "66966966966966966966",
  "99999999966999999988",
  "55454545566555555588",
  "55555555566555555588",
  "55444555566555555588",
  "54444455566555555588",
  "55444555566555555588",
  "88888888866888888888",
  "88888888866888888888",
];
const [BW, BD, BH] = [CARD[0].length / PX, 0.8, CARD.length / (CE * PX)];
const back = CARD.map((r) => r.replaceAll("4", "5"));
const side: Paint = (_s, k) => (k > BH - 0.09 ? "9" : k < 0.17 ? "4" : "8");
const FLAP = 0.26;
const flap: Paint = (s, k) => (k > FLAP - 0.05 || s < 0.05 ? "9" : "5");
const under: Paint = () => "8";
const BOX: Face[] = [
  { o: [-BW / 2, 0, BD / 2], a: [BW, 0, 0], b: [0, BH, 0], paint: papered(CARD, BH) },
  { o: [BW / 2, 0, -BD / 2], a: [-BW, 0, 0], b: [0, BH, 0], paint: papered(back, BH) },
  { o: [BW / 2, 0, BD / 2], a: [0, 0, -BD], b: [0, BH, 0], paint: side },
  { o: [-BW / 2, 0, -BD / 2], a: [0, 0, BD], b: [0, BH, 0], paint: side },
  ...hollow(BW - 0.04, BH, BD - 0.04, 0, plain("1"), plain("1")),
  // the flaps at its two ends, open, from above and from below
  { o: [BW / 2, BH, BD / 2], a: [0, 0, -BD], b: [FLAP, 0.12, 0], paint: under },
  { o: [BW / 2, BH, -BD / 2], a: [0, 0, BD], b: [FLAP, 0.12, 0], paint: flap },
  { o: [-BW / 2, BH, -BD / 2], a: [0, 0, BD], b: [-FLAP, 0.12, 0], paint: under },
  { o: [-BW / 2, BH, BD / 2], a: [0, 0, -BD], b: [-FLAP, 0.12, 0], paint: flap },
];

/* ---------- the house ---------- */

const [W, D, H] = [26 / PX, 1.15, 1.0];
const RISE = 0.86;
const EAVE = 0.2;
const DOOR = { w: 0.86, h: 0.84 };
const PAW = ["7.77.7", "7.77.7", "......", ".7777.", "777777", ".7777."];
const wood = (s: number, k: number, wide: number, lit: number) =>
  k % 0.41 < 0.083 ? (lit ? "4" : "8") : s < 0.07 ? "9" : s > wide - 0.14 ? "8" : lit ? "8" : "5";
const front: Paint = (s, k, lit) => {
  const [i, j] = [Math.abs(s - W / 2) - DOOR.w / 2, k - DOOR.h];
  if (i < 0 && j < 0) return null; // you can see in
  return i < 0.07 && j < 0.085 ? "0" : wood(s, k, W, lit);
};
const wall: Paint = (s, k, lit) => wood(s, k, lit ? D : W, lit);
const gable = (paw: boolean): Paint => (s, k, lit) => {
  if (k > RISE * (1 - Math.abs(s - W / 2) / (W / 2))) return null;
  const [i, j] = [Math.floor((s - W / 2) * PX + 3), 5 - Math.floor((k - 0.1) * CE * PX)];
  if (paw && PAW[j]?.[i] === "7") return "7";
  return lit ? "8" : "9";
};
const slope = RISE / (W / 2);
const low = H - EAVE * slope;
const LONG = Math.hypot(W / 2 + EAVE, H + RISE - low);
/** shingles: pale where the light falls, on the left */
const shingles = (bright: boolean): Paint => (s, k) =>
  k < 0.08 || k > LONG - 0.08 ? (bright ? "6" : "5") : k % 0.3 < 0.07 ? (bright ? "8" : "4") : Math.floor(s * 5 + Math.floor(k / 0.3) * 0.5) % 3 === 0 ? (bright ? "9" : "8") : bright ? "6" : "8";
const ridge = D / 2 + 0.14;
const verge: Paint = (s, k) => {
  const deep = W + 2 * EAVE;
  const down = (H + RISE - low) * (1 - Math.abs(s - deep / 2) / (deep / 2)) - k + 0.1;
  return down >= 0 && down < 0.2 ? "6" : null;
};
const HOUSE: Face[] = [
  ...box(-W / 2 - 0.07, 0, -D / 2 - 0.07, W + 0.14, 0.08, D + 0.14, plain("2"), plain("3")),
  { o: [-W / 2, 0.08, D / 2], a: [W, 0, 0], b: [0, H - 0.08, 0], paint: front },
  { o: [W / 2, 0.08, D / 2], a: [0, 0, -D], b: [0, H - 0.08, 0], paint: wall },
  { o: [W / 2, 0.08, -D / 2], a: [-W, 0, 0], b: [0, H - 0.08, 0], paint: wall },
  { o: [-W / 2, 0.08, -D / 2], a: [0, 0, D], b: [0, H - 0.08, 0], paint: wall },
  // inside: dark, with something soft on the floor
  { o: [-W / 2, 0.08, -0.1], a: [W, 0, 0], b: [0, H, 0], paint: plain("1") },
  { o: [-DOOR.w / 2 - 0.05, 0.08, D / 2], a: [0, 0, -D / 2 - 0.1], b: [0, H, 0], paint: plain("1") },
  { o: [DOOR.w / 2 + 0.05, 0.08, -0.1], a: [0, 0, D / 2 + 0.1], b: [0, H, 0], paint: plain("1") },
  { o: [-W / 2, 0.1, D / 2], a: [W, 0, 0], b: [0, 0, -D / 2], paint: (_s, k) => (k < 0.24 ? "6" : "4") },
  { o: [-W / 2, H, D / 2], a: [W, 0, 0], b: [0, RISE, 0], paint: gable(true) },
  { o: [W / 2, H, -D / 2], a: [-W, 0, 0], b: [0, RISE, 0], paint: gable(false) },
  { o: [W / 2 + EAVE, low, ridge], a: [0, 0, -2 * ridge], b: [-W / 2 - EAVE, H + RISE - low, 0], paint: shingles(false) },
  { o: [-W / 2 - EAVE, low, -ridge], a: [0, 0, 2 * ridge], b: [W / 2 + EAVE, H + RISE - low, 0], paint: shingles(true) },
  { o: [-W / 2 - EAVE, low - 0.02, ridge], a: [W + 2 * EAVE, 0, 0], b: [0, H + RISE - low + 0.12, 0], paint: verge },
  { o: [W / 2 + EAVE, low - 0.02, -ridge], a: [-W - 2 * EAVE, 0, 0], b: [0, H + RISE - low + 0.12, 0], paint: verge },
];

/** both of them, and where the cat is in each: how high, how far forward, and
 *  how many rows of it the doorway shows */
export const NEST_FACES: Record<NestArt, Face[]> = { orn_petbox: BOX, orn_pethouse: HOUSE };
export const NEST_CAT: Record<NestArt, { up: number; near: number; rows: number }> = {
  orn_petbox: { up: 0.05, near: 0, rows: Infinity },
  orn_pethouse: { up: 0.12, near: D / 2 - 0.12, rows: 11 },
};

/** `cat`: its drawing, sitting up or curled, while it is in there; `yaw` as
 *  the city has it */
export function drawNest(into: Uint8Array, yaw: number, art: NestArt, cat: string[] | null): View {
  const from = yaw - NEST_WAY;
  if (art === "orn_petbox") {
    // curled up it lies on the cushion, not on the bottom
    return drawRound(into, BOX, cat ? [{ at: [0, cat.length < 12 ? 0.3 : 0.05, 0], rows: cat }] : [], from, 56, 44);
  }
  // as much of it as the doorway shows
  return drawRound(into, HOUSE, cat ? [{ at: [0, 0.12, D / 2 - 0.12], rows: cat.slice(0, 11) }] : [], from, 56, 52);
}
