/**
 * Taking a picture of the city: what lies over it while you look, and the
 * print that comes out. In the notebook's dots, with the camera's own pieces.
 */

import {
  AMBER, AMBER_DEEP, AMBER_LOW, DARK, MIST, NIGHT, PALE, PAPER, SLATE, STEEL,
  box, bubble, catSits, closeKey, disc, HEART, key, mark, PAW, R,
  type Ctx, type Mood, type Room, type Spot,
} from "../notes/camera-art";

/** a tall phone's picture is 9:16, as a story is; any other screen's is the screen */
const TALL = 16 / 9;
/** kept under the picture, for the thumb */
const THUMB = 54;
export function windowAt(room: Room): Spot {
  const h = Math.min(room.h, Math.round(room.w * TALL));
  return { x: 0, y: Math.max(0, room.h - h - THUMB), w: room.w, h };
}

/** where the four corners stand: a little inside what is kept */
const INSET = 5;
/** the corners of the page's camera: as long, as thick */
const ARM = 12;
const THICK = 2;
export function cornersAt(room: Room): Spot {
  const at = windowAt(room);
  const top = at.y > 0 ? at.y + INSET : Math.max(INSET, room.top - 3);
  return { x: INSET, y: top, w: room.w - 2 * INSET, h: at.y + at.h - INSET - top };
}

/** the way out is in the one place, before the picture and after it: tucked
    into its corner, as far from the one arm as from the other */
const TUCK = THICK + 4;
export const closeAt = (room: Room): Spot => {
  const k = cornersAt(room);
  return { x: k.x + k.w - TUCK - 22, y: k.y + TUCK, w: 22, h: 25 };
};

/** under the thumb, under the picture, and over the bar a phone keeps down there */
export const shutterAt = (room: Room): Spot => ({
  x: Math.floor(room.w / 2) - 21,
  y: room.h - Math.max(room.bottom - 5, 8) - 42,
  w: 42,
  h: 42,
});

/** what was on the glass, cut to what is kept */
export function cutOut(room: Room, glass: { width: number; height: number }) {
  const at = windowAt(room);
  if (at.h >= room.h) return { x: 0, y: 0, w: glass.width, h: glass.height };
  const h = Math.min(glass.height, Math.round(glass.width * TALL));
  return { x: 0, y: Math.min(glass.height - h, Math.round((at.y / room.h) * glass.height)), w: glass.width, h };
}

/** the cat's own height over the print, and the heart over the cat */
const OVER = 40;
const RIM = 5;
const FOOT = 22;
const GAP = 12;
const KEYS = { save: 27, gap: 6, pair: 25 };
const KEYS_H = KEYS.save + KEYS.gap + KEYS.pair;
const TALLEST = 245;

/** the day with the heart after it: one line, in the middle under the picture */
const HEART_W = 5;
export function cardSpots(room: Room, aspect: number, day: number) {
  // the card starts under the way out, which it may be wide enough to reach
  const top = Math.max(room.top, closeAt(room).y + 25 + 5 - OVER);
  const free = room.h - top - room.bottom;
  let h = Math.max(40, Math.min(TALLEST, free - OVER - RIM - FOOT - GAP - KEYS_H));
  let w = Math.round(h * aspect);
  const most = room.w - 2 * RIM - 30;
  if (w > most) {
    w = most;
    h = Math.round(w / aspect);
  }
  const card = { w: w + 2 * RIM, h: RIM + h + FOOT };
  const x = Math.floor((room.w - card.w) / 2);
  const y = top + OVER + Math.max(0, Math.floor((free - OVER - card.h - GAP - KEYS_H) / 2));
  const wide = Math.min(160, Math.max(125, card.w));
  const kx = Math.floor((room.w - wide) / 2);
  const ky = y + card.h + GAP;
  const half = Math.floor((wide - 5) / 2);
  const letters = Math.ceil(day);
  const line = x + RIM + Math.round((w - letters - 2 * HEART_W) / 2);
  const low = ky + KEYS.save + KEYS.gap;
  return {
    card: { x, y, ...card },
    photo: { x: x + RIM, y: y + RIM, w, h },
    date: { x: line, y: y + RIM + h + 5, w: letters, h: 9 },
    heart: { x: line + letters + HEART_W, y: y + RIM + h + 7, w: HEART_W, h: 5 },
    said: { x: x + 42, y: y - 27 },
    save: { x: kx, y: ky, w: wide, h: KEYS.save },
    share: { x: kx, y: low, w: half, h: KEYS.pair },
    again: { x: kx + wide - half, y: low, w: half, h: KEYS.pair },
    /** when there is nobody to share with */
    onlyAgain: { x: kx, y: low, w: wide, h: KEYS.pair },
  };
}

/* ── looking ── */
/** amber, with a dark line round it so that it is seen over a lit window too */
function corners(c: Ctx, { x, y, w, h }: Spot) {
  for (const [ink, o] of [[NIGHT, 1], [AMBER, 0]] as const)
    for (const right of [false, true])
      for (const low of [false, true]) {
        R(c, ink, (right ? x + w - ARM : x) - o, (low ? y + h - THICK : y) - o, ARM + 2 * o, THICK + 2 * o);
        R(c, ink, (right ? x + w - THICK : x) - o, (low ? y + h - ARM : y) - o, THICK + 2 * o, ARM + 2 * o);
      }
}

/** `open`: how far out the corners still are, on their way to their place */
export function aimOver(c: Ctx, room: Room, down: string | null, open = 0) {
  const k = cornersAt(room);
  const d = down === "shutter" ? -1 : open;
  corners(c, { x: k.x - d, y: k.y - d, w: k.w + 2 * d, h: k.h + 2 * d });
  closeKey(c, closeAt(room), down === "close");
  const s = shutterAt(room);
  const x = s.x + 21;
  const y = s.y + 21;
  const low = down === "shutter" ? 1 : 0;
  disc(c, NIGHT, x, y + 1, 20);
  disc(c, MIST, x, y, 19);
  disc(c, PAPER, x, y - 1, 18);
  disc(c, NIGHT, x, y, 15);
  disc(c, AMBER_LOW, x, y, 14);
  disc(c, AMBER, x, y - 1 + low, 13);
  mark(c, PAW, AMBER_DEEP, x - 8, y - 6 + low);
}

/* ── the print ── */
/** a page of the album: the camera's own leather, gone quiet */
const GROOVE = "#242830";
const RIDGE = "#323741";
function leaf(c: Ctx, w: number, h: number) {
  R(c, DARK, 0, 0, w, h);
  for (let j = 0; j < h; j += 3)
    for (let i = (j / 3) % 2 ? 1 : 3; i < w; i += 4) {
      R(c, RIDGE, i, j, 1, 1);
      R(c, GROOVE, i, j + 1, 1, 1);
    }
}

/** what holds a print in an album: one over each corner */
const HOLD = 13;
const LIP = 2;
/** the four go on one after the other, each from a little way out */
const NEXT = 90;
const SNAP = [5, 3, 1];
const FRAME = 45;
/** how far out the nth still is, so long after the picture was kept; null while it is not there */
export function holderOut(n: number, since: number): number | null {
  const t = since - n * NEXT;
  return t < 0 ? null : (SNAP[Math.floor(t / FRAME)] ?? 0);
}
export const holdersOf = ({ x, y, w, h }: Spot): Spot[] => {
  const size = { w: HOLD + 1, h: HOLD + 1 };
  const [l, t, r, b] = [x - LIP, y - LIP, x + w + LIP - HOLD - 1, y + h + LIP - HOLD - 1];
  return [{ x: l, y: t, ...size }, { x: r, y: t, ...size }, { x: r, y: b, ...size }, { x: l, y: b, ...size }];
};
function holders(c: Ctx, card: Spot, since: number) {
  holdersOf(card).forEach((at, n) => {
    const out = holderOut(n, since);
    if (out === null) return;
    const right = n === 1 || n === 2;
    const low = n > 1;
    for (let j = 0; j <= HOLD; j += 1) {
      const long = HOLD - j;
      const y = low ? at.y + HOLD - j + out : at.y + j - out;
      /** `i` counts from the corner inwards, on either side */
      const run = (ink: string, i: number, n: number) =>
        R(c, ink, right ? at.x + HOLD - i - n + 1 + out : at.x + i - out, y, n, 1);
      run(NIGHT, 0, long + 1);
      if (j === 0) continue;
      if (long > 1) run(SLATE, 1, long - 1);
      if (long > 1) run(STEEL, long - 1, 1);
    }
  });
}

export function printStill(c: Ctx, room: Room, s: ReturnType<typeof cardSpots>) {
  leaf(c, room.w, room.h);
  const { x, y, w, h } = s.card;
  box(c, NIGHT, x + 4, y + 3, w, h, 2);
  box(c, NIGHT, x - 1, y - 1, w + 2, h + 2, 2);
  box(c, PAPER, x, y, w, h, 2);
  R(c, PALE, x + w - 2, y + 4, 2, h - 8);
  R(c, PALE, x + 1, y + h - 3, w - 2, 3);
  R(c, NIGHT, s.photo.x, s.photo.y, s.photo.w, s.photo.h);
}

export function printLive(
  c: Ctx,
  room: Room,
  s: ReturnType<typeof cardSpots>,
  o: { mood: Mood; down: string | null; kept: boolean; since: number; speech: number; share: boolean },
) {
  mark(c, HEART, AMBER, s.heart.x, s.heart.y);
  if (o.kept) holders(c, s.card, o.since);
  catSits(c, s.card.x + 8, s.card.y, o.mood, false);
  if (o.speech) bubble(c, s.said.x, s.said.y, o.speech, "left");
  closeKey(c, closeAt(room), o.down === "close");
  key(c, s.save, o.kept || o.down === "save", !o.kept);
  if (o.share) key(c, s.share, o.down === "share");
  key(c, o.share ? s.again : s.onlyAgain, o.down === "again");
}
