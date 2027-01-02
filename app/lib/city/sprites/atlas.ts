/**
 * Packs the ASCII sprites into one RGBA atlas for a DataTexture.
 * Encoding contract with the quantise pass (city3d QUANT_FRAG):
 *   alpha = 255            → transparent (the sprite shader discards)
 *   alpha = i*8 + 4        → ink i ((i+0.5)/32), bypasses the whole tone
 *                            pipeline — hand-drawn pixels land on exact
 *                            inks, never dithered. 0-9 are the greys in
 *                            ink.ts, 10-19 the amber ramp: drawn as 'a'-'j',
 *                            or added by the sprite shader to dress you.
 * RGB is left black; only alpha carries meaning. Pure and testable.
 */

import { brollies } from "./brolly";
import { SPRITES } from "./data";
import { inkAt } from "./ink";

export type SpriteFrame = { x: number; y: number; w: number; h: number };

export type SpriteAtlas = {
  /** how wide it is, and how tall: it grows downwards when there is more to hold */
  size: number;
  tall: number;
  data: Uint8Array;
  frames: Record<string, SpriteFrame>;
};

/** creatures whose sprites get the automatic finishing passes */
const WALKER_RE = /^(npc\d+|you|cat|dog|pet_[SEN])_/;

/** a '1' pixel with skin on both sides is an eye. Eyes are two pixels tall:
 *  the lid closes over the upper one and leaves a lash line below */
function blinkOf(rows: string[]): string[] | null {
  const skin = (ch: string | undefined) => ch === "6" || ch === "9";
  const isEye = (y: number, x: number) =>
    rows[y]?.[x] === "1" && skin(rows[y][x - 1]) && skin(rows[y][x + 1]);
  let found = false;
  const out = rows.map((row, y) =>
    [...row]
      .map((ch, x) => {
        if (!isEye(y, x)) return ch;
        found = true;
        return isEye(y - 1, x) ? "8" : "6";
      })
      .join(""),
  );
  return found ? out : null;
}

/** fill the gap between the feet on the last row with a contact shadow */
function groundShadow(rows: string[]): string[] {
  const last = rows[rows.length - 1];
  let lo = -1;
  let hi = -1;
  for (let x = 0; x < last.length; x += 1) {
    if (last[x] !== ".") {
      if (lo < 0) lo = x;
      hi = x;
    }
  }
  if (lo < 0 || hi - lo < 2) return rows;
  const chars = last.split("");
  for (let x = lo; x <= hi; x += 1) if (chars[x] === ".") chars[x] = "1";
  return [...rows.slice(0, -1), chars.join("")];
}

/** `wet`: with everybody's umbrella too. Only when it rains: they are as much
 *  again as a quarter of the sheet */
export function buildAtlas(extra?: Record<string, string[]>, wet = false): SpriteAtlas {
  const size = 1024;
  const frames: Record<string, SpriteFrame> = {};
  let cx = 1;
  let cy = 1;
  let shelf = 0;
  const sheet: Record<string, string[]> = { ...SPRITES, ...(extra ?? {}) };
  for (const [name, rows] of Object.entries(sheet)) {
    if (!WALKER_RE.test(name)) continue;
    sheet[name] = groundShadow(rows);
    if (/_S_i$/.test(name)) {
      const blink = blinkOf(sheet[name]);
      if (blink) sheet[`${name}_blink`] = blink;
    }
  }
  if (wet) Object.assign(sheet, brollies(sheet));
  // the tall ones first: a row of them is as high as the highest in it
  const order = Object.entries(sheet).sort(([, a], [, b]) => b.length - a.length);
  for (const [name, rows] of order) {
    const w = rows[0].length;
    const h = rows.length;
    for (const r of rows) {
      if (r.length !== w) throw new Error(`ragged sprite: ${name}`);
    }
    if (cx + w + 1 > size) {
      cx = 1;
      cy += shelf + 1;
      shelf = 0;
    }
    frames[name] = { x: cx, y: cy, w, h };
    cx += w + 1;
    shelf = Math.max(shelf, h);
  }
  const tall = Math.max(size, Math.ceil((cy + shelf + 1) / 256) * 256);
  if (tall > size * 2) throw new Error("sprite atlas overflow — grow size");
  const data = new Uint8Array(size * tall * 4);
  for (let i = 3; i < data.length; i += 4) data[i] = 255; // all transparent
  for (const [name, rows] of order) {
    const { x: cx, y: cy, w, h } = frames[name];
    for (let y = 0; y < h; y += 1) {
      for (let x = 0; x < w; x += 1) {
        const ch = rows[y][x];
        if (ch === ".") continue;
        const idx = inkAt(ch);
        if (!(idx >= 0 && idx < 20) || (idx > 9 && ch < "a")) throw new Error(`bad pixel '${ch}' in ${name}`);
        data[((cy + y) * size + cx + x) * 4 + 3] = idx * 8 + 4;
      }
    }
  }
  return { size, tall, data, frames };
}
