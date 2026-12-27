import { MAIL_ICON } from "./icons";

/**
 * The letter being opened, drawn frame by frame from the sealed envelope:
 * the wax cracks, the flap lifts and folds back, the sheet slides out.
 * Every frame shares one canvas, with room above for the flap and the sheet.
 */

const W = MAIL_ICON[0].length;
/** empty rows above the envelope */
export const MAIL_HEADROOM = 24;
const FLAP = 18;
const MID = (W - 1) / 2;
const WAX = /[:;<]/;

/** `flap` runs from 1 (shut) through 0 (edge on) to -1 (folded back); `wax`
 *  is how far the two halves have slid apart, or whole, or gone */
type Pose = { flap: number; wax: "whole" | "gone" | number; sheet: number };

const CRACK = 110;
const SPLIT = 240;
const FLAP_DONE = 700;
const SHEET_DONE = 1240;
const END = 1360;
const TICK = 1000 / 60;

const soft = (v: number) => {
  const c = Math.min(1, Math.max(0, v));
  return c * c * (3 - 2 * c);
};

function poseAt(ms: number): Pose {
  if (ms <= 0) return { flap: 1, wax: "whole", sheet: 0 };
  if (ms < CRACK) return { flap: 1, wax: 0, sheet: 0 };
  if (ms < SPLIT) return { flap: 1, wax: 1 + Math.floor((4 * (ms - CRACK)) / (SPLIT - CRACK)), sheet: 0 };
  return {
    flap: Math.cos(Math.PI * soft((ms - SPLIT) / (FLAP_DONE - SPLIT))) * 0.999,
    wax: "gone",
    // it starts to rise as the flap settles, so the two are one gesture
    sheet: Math.round(22 * soft((ms - FLAP_DONE + 90) / (SHEET_DONE - FLAP_DONE + 90))),
  };
}

/** half the flap's width on the row `y` below its hinge, for a flap `len` tall */
const halfAt = (y: number, len: number) => (MID - 1) * (1 - y / len);

function draw({ flap, wax, sheet }: Pose): string[] {
  const g = Array.from({ length: MAIL_ICON.length + MAIL_HEADROOM }, () => Array<string>(W).fill("."));
  const put = (x: number, y: number, ch: string) => {
    const row = g[y + MAIL_HEADROOM];
    if (row && x >= 0 && x < W) row[x] = ch;
  };
  const shut = flap === 1;
  const inMouth = (x: number, y: number) => y >= 1 && y <= FLAP && Math.abs(x - MID) <= halfAt(y - 1, FLAP);

  if (shut) {
    MAIL_ICON.forEach((row, y) => [...row].forEach((ch, x) => ch !== "." && put(x, y, WAX.test(ch) ? "6" : ch)));
  } else {
    // folded back, the flap stands behind everything
    if (flap < 0) {
      const len = Math.round(FLAP * -flap);
      for (let y = 0; y <= len; y += 1) {
        const half = halfAt(y, len + 1);
        for (let x = Math.ceil(MID - half); x <= Math.floor(MID + half); x += 1) {
          const edge = Math.abs(x - MID) > half - 1.6 || y === len;
          put(x, -y, edge ? "0" : x < MID ? "9" : "5");
        }
      }
    }
    // the inside of the envelope
    for (let y = 0; y < MAIL_ICON.length; y += 1)
      for (let x = 0; x < W; x += 1) if (MAIL_ICON[y][x] !== ".") put(x, y, y === 0 && flap < 0 ? "8" : "3");
    // the sheet, standing in it
    if (flap < -0.6)
      for (let y = 0; y < 29 + sheet; y += 1)
        for (let x = 5; x < W - 5; x += 1) {
          const side = x === 5 || x === W - 6 || y === 0;
          const line = y >= 5 && (y - 5) % 4 === 0 && x > 10 && x < (y === 13 ? 28 : W - 11);
          put(x, 3 + y - sheet, side ? "0" : line ? "5" : "7");
        }
    // the pocket in front of it
    MAIL_ICON.forEach((row, y) =>
      [...row].forEach((ch, x) => {
        if (y === 0 || ch === "." || inMouth(x, y)) return;
        const lip = inMouth(x - 1, y) || inMouth(x + 1, y) || inMouth(x, y - 1);
        put(x, y, lip ? "8" : WAX.test(ch) ? "6" : ch);
      }),
    );
    // still coming down over it, the flap is in front
    if (flap > 0) {
      const len = Math.max(2, Math.round(FLAP * flap));
      for (let y = 0; y <= len; y += 1) {
        const half = halfAt(y, len + 1);
        for (let x = Math.ceil(MID - half); x <= Math.floor(MID + half); x += 1)
          put(x, y, y === 0 ? "0" : Math.abs(x - MID) > half - 1.6 || y === len ? "5" : x < MID ? "6" : "9");
      }
    }
  }

  // the wax is pressed onto the shut flap, and comes away in two halves
  if (shut)
    MAIL_ICON.forEach((row, y) =>
      [...row].forEach((ch, x) => {
        if (!WAX.test(ch)) return;
        const seam = Math.floor(MID) + (y % 4 < 2 ? 0 : 1);
        if (wax === "whole") put(x, y, ch);
        else if (wax === 0) put(x, y, x === seam ? "0" : ch);
        else if (x !== seam) put(x + (x < seam ? -1 : 1) * Number(wax), y + Number(wax), ch);
      }),
    );
  return g.map((r) => r.join(""));
}

let drawn: string[][] | null = null;

/** the whole opening at sixty pictures a second; the first is still sealed.
 *  Neighbours that look the same ARE the same, so nothing is painted twice. */
export function mailFrames(): string[][] {
  if (drawn) return drawn;
  const seen = new Map<string, string[]>();
  drawn = Array.from({ length: Math.ceil(END / TICK) + 1 }, (_, i) => {
    const rows = draw(poseAt(i * TICK));
    const key = rows.join();
    if (!seen.has(key)) seen.set(key, rows);
    return seen.get(key)!;
  });
  return drawn;
}

/** which picture is up this long after the tap */
export const mailFrameAt = (ms: number): number =>
  Math.min(mailFrames().length - 1, Math.max(1, Math.floor(ms / TICK)));
