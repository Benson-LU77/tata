/**
 * The camera, drawn: its back while you look through it, its front while the
 * photo comes out, and the album a photo is picked from; the album page a
 * day's photo is kept on; and the notebook itself, bound in the same leather.
 * Everything here is in the notebook's dots (two CSS pixels each on a phone)
 * and knows nothing about cameras: page-camera.tsx says what is looked at.
 *
 * Greys throughout. Amber is you, and what you are about to press.
 */

import { ALL_INK, AMBER_INK, INK, inkAt } from "../city/sprites/ink";
import { SPRITES } from "../city/sprites/data";
import { composePet, pale, type PetWear } from "../city/sprites/pet";
import { DOTS_H, DOTS_W } from "./photo";

export type Scene = "aim" | "shot" | "choose";
/** the screen in dots, and how much of it the phone keeps for itself */
export type Room = { w: number; h: number; top: number; bottom: number };
export type Spot = { x: number; y: number; w: number; h: number };
export type Layout = {
  /** everything is drawn from here */
  ox: number;
  oy: number;
  /** rows of the picture that are in sight */
  tall: number;
  /** what a low screen takes away */
  less: number;
};

const WIDE = 197;
const TALL = 208;
/** the dots each scene needs at its tallest, and what it can do without */
const NEED: Record<Scene, { full: number; spare: number }> = {
  aim: { full: 359, spare: 108 },
  shot: { full: 362, spare: 55 },
  choose: { full: 360, spare: 108 },
};
/** all three hang from the same height, so the way out never moves */
const TALLEST = Math.max(...Object.values(NEED).map((n) => n.full));
/** the least a screen must hold */
export const LEAST = { w: 180, h: 307 };

export function layOut(scene: Scene, room: Room): Layout {
  const free = room.h - room.top - room.bottom;
  const { full, spare } = NEED[scene];
  const less = Math.min(spare, Math.max(0, full - free));
  return {
    ox: Math.floor((room.w - WIDE) / 2),
    oy: room.top + Math.max(0, Math.floor((free - TALLEST) / 2)),
    tall: scene === "shot" ? TALL : TALL - less,
    less,
  };
}

/** what can be pressed, and where words go */
export const CLOSE: Spot = { x: 166, y: 0, w: 22, h: 25 };
export const aimSpots = ({ less }: Layout) => {
  const y = 287 - less;
  return {
    window: { x: 21, y: 51, w: DOTS_W, h: TALL - less },
    shutter: { x: 67, y: y - 13, w: 62, h: 62 },
    album: { x: 24, y, w: 28, h: 28 },
    flip: { x: 145, y, w: 28, h: 28 },
    lamp: { x: 16, y: 20, w: 43, h: 24 },
    zoom: { x: 59, y: 20, w: 44, h: 24 },
  };
};
const pair = (y: number) => ({ yes: { x: 18, y, w: 81, h: 25 }, no: { x: 103, y, w: 76, h: 25 } });
/** the same camera, holding still what it has just seen */
export const fitSpots = (l: Layout) => ({ window: aimSpots(l).window, zoom: aimSpots(l).zoom, ...pair(293 - l.less) });
export const shotSpots = ({ less }: Layout) => ({
  date: { x: 14, y: 171 - headroom(less), w: 160, h: 9 },
  said: 40 - headroom(less),
  ...pair(316 - less),
});
export const albumSpots = ({ less }: Layout) => ({
  window: { x: 20, y: 52, w: DOTS_W, h: TALL - less },
  say: { x: 12, y: 279 - less, w: 173, h: 9 },
  ...pair(304 - less),
});
/** a low screen first closes the gap over your hat, then shortens the lens */
const headroom = (less: number) => Math.min(23, less);

export type Ctx = CanvasRenderingContext2D;
export const [NIGHT, , , DARK, SLATE, MIST, PALE, PAPER, STEEL] = INK;
export const AMBER = "#e8b464";
export const AMBER_LOW = "#b07f3e";
export const AMBER_DEEP = "#7c5a2c";
const GLEAM = "#fbf5e6";

export const R = (c: Ctx, ink: string, x: number, y: number, w: number, h: number) => {
  c.fillStyle = ink;
  c.fillRect(x, y, w, h);
};
const CORNERS: Record<number, number[]> = { 1: [1], 2: [2, 1], 4: [4, 2, 1, 1], 6: [6, 4, 3, 2, 1, 1] };
export const box = (c: Ctx, ink: string, x: number, y: number, w: number, h: number, round = 4) => {
  const cut = CORNERS[round];
  for (let i = 0; i < h; i += 1) {
    const k = cut[Math.min(i, h - 1 - i)] ?? 0;
    R(c, ink, x + k, y + i, w - 2 * k, 1);
  }
};
export const disc = (c: Ctx, ink: string, x: number, y: number, r: number) => {
  for (let j = -r; j < r; j += 1) {
    const w = Math.round(Math.sqrt(r * r - (j + 0.5) ** 2));
    R(c, ink, x - w, y + j, w * 2, 1);
  }
};
const rows = (c: Ctx, art: string[], ink: string[], x: number, y: number, dot = 2) =>
  art.forEach((row, j) => {
    for (let i = 0; i < row.length; i += 1) if (row[i] !== ".") R(c, ink[inkAt(row[i])], x + i * dot, y + j * dot, dot, dot);
  });
const plus = (c: Ctx, ink: string, x: number, y: number, r: number) => {
  R(c, ink, x, y - r, 1, 2 * r + 1);
  R(c, ink, x - r, y, 2 * r + 1, 1);
};
const gleam = (c: Ctx, ink: string, x: number, y: number, r: number) => {
  for (let t = 3.35; t < 4.55; t += 0.03) R(c, ink, Math.round(x + Math.cos(t) * r), Math.round(y + Math.sin(t) * r), 2, 1);
};

/* ── the cat ── */
const CAT = SPRITES.cat_S_i;
const dressed: Partial<Record<PetWear, { open: string[]; shut: string[] }>> = {};
/** your own, with whatever you put round its neck */
const catIn = ({ shut, wear = "collar" }: Mood) => {
  const cast = (dressed[wear] ??= (({ pet_S_i: open, pet_S_shut }) => ({ open, shut: pet_S_shut }))(composePet(wear)));
  return shut ? cast.shut : cast.open;
};
/** what shows that it liked that */
const fond = (c: Ctx, mood: Mood, x: number, y: number) => {
  if (mood.heart) rows(c, SPRITES.emote_heart, INK, x, y, 1);
};
const TAIL = [
  "..00000......",
  ".0444440.....",
  "044444440....",
  "0440004440...",
  ".00...0440...",
  ".......0440..",
  ".......0480..",
  ".......0440..",
  ".......0480..",
];
const TAIL_IN = ["......0440...", "......0660...", ".....0660....", ".....000....."];
const TAIL_OUT = [".......0440..", ".......0660..", "........0660.", ".........000."];

export type Mood = { shut: boolean; wag: boolean; wear?: PetWear; heart?: boolean };
/** where a finger finds it, for the drawing below */
export const catSpot = (x: number, foot: number): Spot => ({ x: x - 2, y: foot - 28, w: 32, h: 30 });
export const catSpots = {
  aim: catSpot(120, 37),
  shot: (l: Layout) => catSpot(63, 195 - headroom(l.less) - CARD_H),
  kept: (s: ReturnType<typeof keptSpots>) => catSpot(keptCat(s), s.card.y - 1),
};

export function catSits(c: Ctx, x: number, foot: number, mood: Mood, tail: boolean) {
  if (tail) rows(c, pale([...TAIL, ...(mood.wag ? TAIL_OUT : TAIL_IN)]), INK, x + 22, foot - 6, 1);
  rows(c, catIn(mood), ALL_INK, x, foot - CAT.length * 2 + 2);
  // beside its head; over it where somebody is already talking there
  if (tail) fond(c, mood, x + 29, foot - 26);
  else fond(c, mood, x + 8, foot - 39);
}

/** holding on to the top of the frame */
function catHangs(c: Ctx, x: number, edge: number, mood: Mood) {
  R(c, NIGHT, x - 2, edge - 1, 30, 1);
  rows(c, catIn(mood).slice(0, 9), ALL_INK, x, edge - 18);
  for (const paw of [x - 1, x + 20]) {
    box(c, NIGHT, paw - 1, edge - 4, 9, 9, 2);
    box(c, PAPER, paw, edge - 3, 7, 7, 2);
    R(c, MIST, paw + 2, edge + 1, 1, 3);
    R(c, MIST, paw + 4, edge + 1, 1, 3);
  }
}

/* ── pieces ── */
export function snow(c: Ctx, w: number, h: number) {
  R(c, DARK, 0, 0, w, h);
  const n = Math.round((w * h) / 1400);
  for (let i = 0; i < n; i += 1) {
    const big = i % 9 ? 1 : 2;
    // golden steps: evenly strewn, and in no rows on any screen
    R(c, i % 4 ? SLATE : MIST, Math.floor(((i * 0.7548777 + 0.31) % 1) * w), Math.floor(((i * 0.5698403 + 0.17) % 1) * h), big, big);
  }
}

/** leather: dark, with a slanting weave */
function hide(c: Ctx, x: number, y: number, w: number, h: number) {
  R(c, SLATE, x, y, w, h);
  for (let j = 1; j < h - 1; j += 3)
    for (let i = j % 2 ? 1 : 3; i < w - 1; i += 4) {
      R(c, DARK, x + i, y + j, 1, 1);
      R(c, STEEL, x + i, y + j - 1, 1, 1);
    }
  R(c, NIGHT, x, y, w, 1);
  R(c, DARK, x, y + 1, w, 1);
  R(c, NIGHT, x, y + h - 1, w, 1);
}

function shell(c: Ctx, y: number, h: number, band: number, bandH: number) {
  for (const x of [3, 186]) {
    box(c, NIGHT, x, y + 14, 8, 14, 2);
    box(c, MIST, x + 1, y + 15, 6, 11, 2);
    R(c, PAPER, x + 2, y + 16, 2, 8);
  }
  box(c, NIGHT, 9, y + 3, 179, h, 6);
  box(c, NIGHT, 9, y, 179, h, 6);
  box(c, MIST, 11, y + 2, 175, h - 4, 6);
  box(c, PALE, 11, y + 2, 175, h - 7, 6);
  R(c, PAPER, 17, y + 2, 163, 1);
  R(c, PAPER, 11, y + 8, 1, h - 22);
  hide(c, 11, band, 175, bandH);
  R(c, MIST, 11, band + bandH, 175, 1);
  R(c, PAPER, 11, band + bandH + 1, 175, 1);
}

function flashLamp(c: Ctx, x: number, y: number) {
  box(c, NIGHT, x, y, 32, 20, 4);
  box(c, MIST, x + 1, y + 1, 30, 17, 4);
  box(c, PAPER, x + 2, y + 2, 28, 13, 2);
  for (let i = 0; i < 3; i += 1) R(c, PALE, x + 5, y + 5 + i * 3, 22, 1);
}

const BOLT = ["....##.", "...##..", "..##...", ".#####.", "...##..", "..##...", ".##....", ".#....."];
/** the same lamp from behind, where it is switched. It stands behind the
 *  body, so only what is above row 37 is there to be drawn */
function lampKey(c: Ctx, lit: boolean, down: boolean) {
  const y = down ? 25 : 24;
  c.save();
  c.beginPath();
  c.rect(20, 23, 36, 14);
  c.clip();
  R(c, NIGHT, 23, 24, 30, 1);
  box(c, lit ? AMBER_LOW : MIST, 21, y, 34, 20, 4);
  box(c, lit ? AMBER : PAPER, 22, y + 1, 32, 20, 2);
  for (let i = 0; i < 3; i += 1) for (const x of [25, 43]) R(c, lit ? GLEAM : PALE, x, y + 3 + i * 3, 8, 1);
  mark(c, BOLT, lit ? AMBER_DEEP : SLATE, 35, y + 3);
  c.restore();
  if (!lit) return;
  // to the left only: above it is where the cat talks
  R(c, AMBER, 14, 30, 4, 2);
  R(c, AMBER, 15, 24, 2, 2);
  R(c, AMBER, 17, 26, 2, 2);
}

const DIGITS: Record<string, string[]> = {
  "0": [".###.", "#...#", "#...#", "#...#", "#...#", "#...#", ".###."],
  "1": [".#.", "##.", ".#.", ".#.", ".#.", ".#.", "###"],
  "2": [".###.", "#...#", "....#", "..##.", ".#...", "#....", "#####"],
  "3": [".###.", "#...#", "....#", "..##.", "....#", "#...#", ".###."],
  "4": ["...#.", "..##.", ".#.#.", "#..#.", "#####", "...#.", "...#."],
  "5": ["#####", "#....", "####.", "....#", "....#", "#...#", ".###."],
  "6": [".###.", "#....", "#....", "####.", "#...#", "#...#", ".###."],
  "7": ["#####", "....#", "...#.", "...#.", "..#..", "..#..", "..#.."],
  "8": [".###.", "#...#", "#...#", ".###.", "#...#", "#...#", ".###."],
  "9": [".###.", "#...#", "#...#", ".####", "....#", "....#", ".###."],
  ".": [".", ".", ".", ".", ".", ".", "#"],
  x: [".....", ".....", "#...#", ".#.#.", "..#..", ".#.#.", "#...#"],
};
/** what you look through, and how near it brings things. It stands behind the
 *  body like the lamp beside it */
function zoomKey(c: Ctx, zoom: number, down: boolean) {
  const on = zoom > 1;
  const x = 60;
  const w = 36;
  const y = down ? 24 : 23;
  c.save();
  c.beginPath();
  c.rect(x, 23, w, 14);
  c.clip();
  box(c, NIGHT, x, y, w, 20, 4);
  box(c, on ? AMBER_LOW : MIST, x + 1, y + 1, w - 2, 20, 4);
  box(c, on ? AMBER : PAPER, x + 2, y + 2, w - 4, 20, 2);
  const art = [...`${zoom}x`].map((sign) => DIGITS[sign]);
  let at = x + Math.round((w - art.reduce((sum, rows) => sum + rows[0].length + 1, -1)) / 2);
  for (const sign of art) {
    mark(c, sign, NIGHT, at, y + 5);
    at += sign[0].length + 1;
  }
  c.restore();
}

function point(c: Ctx, px: number, py: number, dir: 1 | -1, flat: boolean) {
  for (const [ink, extra] of [[NIGHT, 1], [AMBER, 0]] as const)
    for (let i = 0; i < 6; i += 1) {
      const half = i + 1 + extra;
      const a = dir > 0 ? i : 5 - i;
      if (flat) R(c, ink, px + a - extra, py - half, 1 + 2 * extra, 2 * half);
      else R(c, ink, px - half, py + a - extra, 2 * half, 1 + 2 * extra);
    }
}

/** four paper corners holding something down, from (x, y) to (r, b) */
function corners(c: Ctx, x: number, y: number, r: number, b: number, size: number) {
  for (const [ink, off, n] of [[NIGHT, 0, size], [PALE, 1, size - 3], [MIST, 3, size - 10]] as const)
    for (let i = 0; i < n; i += 1) {
      const w = n - i;
      for (const cx of [x + off, r - off - w]) {
        R(c, ink, cx, y + off + i, w, 1);
        R(c, ink, cx, b - off - i - 1, w, 1);
      }
    }
}

/** `side`: gone nearer to, a picture has somewhere to go to the sides as well */
export type Way = { axis: "x" | "y" | null; at: number; side?: number | null; band: number; bob: number };

/** which ways the frame can still go; none where there is nothing further */
function arrows(c: Ctx, l: Layout, x: number, top: number, o: Way) {
  if (o.axis === "y") {
    if (o.at > 0 && o.band >= 20) point(c, x + 78, top - 16 - o.bob, 1, false);
    if (o.at < 1 && o.band <= l.tall - DOTS_H - 20) point(c, x + 78, top + DOTS_H + 10 + o.bob, -1, false);
  }
  const side = o.axis === "x" ? o.at : (o.side ?? null);
  if (side !== null) {
    if (side > 0) point(c, x + 5 - o.bob, top + 42, 1, true);
    if (side < 1) point(c, x + 145 + o.bob, top + 42, -1, true);
  }
}

function frame(c: Ctx, x: number, y: number) {
  R(c, PAPER, x - 1, y - 1, DOTS_W + 2, 1);
  R(c, PAPER, x - 1, y + DOTS_H, DOTS_W + 2, 1);
  R(c, PAPER, x - 1, y, 1, DOTS_H);
  R(c, PAPER, x + DOTS_W, y, 1, DOTS_H);
  for (const right of [false, true])
    for (const low of [false, true]) {
      R(c, AMBER, right ? x + 146 : x - 2, low ? y + 84 : y - 2, 12, 2);
      R(c, AMBER, right ? x + 156 : x - 2, low ? y + 74 : y - 2, 2, 12);
    }
}

export function bubble(c: Ctx, x: number, y: number, w: number, tail: "left" | "right") {
  box(c, NIGHT, x, y, w, 19, 4);
  box(c, PAPER, x + 1, y + 1, w - 2, 17, 4);
  for (let i = 0; i < 5; i += 1) {
    if (tail === "right") {
      R(c, NIGHT, x + w - 1, y + 6 + i, 6 - i, 1);
      R(c, PAPER, x + w - 2, y + 6 + i, 5 - i, 1);
    } else {
      R(c, NIGHT, x - 5 + i, y + 6 + i, 6 - i, 1);
      R(c, PAPER, x - 4 + i, y + 6 + i, 6 - i, 1);
    }
  }
  R(c, NIGHT, tail === "right" ? x + w - 1 : x - 5, y + 5, 6, 1);
}

/** a key with some height to it; pressed, it loses that height */
export function key(c: Ctx, at: Spot, down: boolean, amber = false, round = 4) {
  const { x, w } = at;
  const y = at.y + (down ? 2 : 0);
  const h = at.h - (down ? 2 : 0);
  box(c, NIGHT, x, y, w, h, round);
  if (!down) box(c, amber ? AMBER_LOW : MIST, x + 1, y + 1, w - 2, h - 2, round);
  box(c, amber ? AMBER : PAPER, x + 1, y + 1, w - 2, h - (down ? 2 : 5), round);
}

const FLIP = ["...####.....", "..#....#..#.", ".#......###.", ".#.....####.", "............", "............", ".####.....#.", ".###......#.", ".#..#....#..", ".....####..."];
const PICTURE = ["############", "#..........#", "#.......##.#", "#.......##.#", "#..#.......#", "#.###...#..#", "#######.##.#", "############", "############", "############"];
export const PAW = ["....##....##....", "...####..####...", "...####..####...", ".#..##....##..#.", "###..........###", "###..######..###", ".#..########..#.", "...##########...", "...##########...", "...##########...", "....###..###...."];
const CROSS = ["##....##", ".##..##.", "..####..", "...##...", "..####..", ".##..##.", "##....##"];
export const HEART = ["##.##", "#####", "#####", ".###.", "..#.."];
export const mark = (c: Ctx, art: string[], ink: string, x: number, y: number) =>
  art.forEach((row, j) => {
    for (let i = 0; i < row.length; i += 1) if (row[i] === "#") R(c, ink, x + i, y + j, 1, 1);
  });

export function closeKey(c: Ctx, at: Spot, down: boolean) {
  key(c, at, down);
  mark(c, CROSS, INK[1], at.x + (at.w - 8) / 2, at.y + Math.floor((at.h - 9) / 2) + (down ? 2 : 0));
}
const roundKey = (c: Ctx, at: Spot, down: boolean, art: string[], tag: number) => {
  key(c, at, down, false, 6);
  mark(c, art, DARK, at.x + 8, at.y + (down ? 9 : 7));
  const w = Math.ceil(tag) + 6;
  box(c, DARK, at.x + 14 - Math.floor(w / 2), at.y + 31, w, 11, 2);
};

/* ── 1 · looking through it ── */
export function aimStill(c: Ctx, { less }: Layout) {
  box(c, NIGHT, 20, 23, 36, 18, 4);
  shell(c, 37, 318 - less, 267 - less, 78);
  box(c, MIST, 16, 46, 165, TALL + 8 - less);
  box(c, PAPER, 16, 47, 165, TALL + 8 - less);
  box(c, NIGHT, 17, 47, 163, TALL + 7 - less);
}

export function aimLive(
  c: Ctx,
  l: Layout,
  o: Way & { picture: CanvasImageSource | null; mood: Mood; down: string | null; tags: [number, number]; still: boolean; lit: boolean; zoom: number },
) {
  const s = aimSpots(l);
  if (o.picture) {
    c.drawImage(o.picture, s.window.x, s.window.y);
    frame(c, s.window.x, s.window.y + o.band);
    arrows(c, l, s.window.x, s.window.y + o.band, o);
  }
  const x = 98;
  const y = s.shutter.y + 32;
  const d = o.down === "shutter" ? 2 : 0;
  disc(c, NIGHT, x, y + 1, 31);
  disc(c, MIST, x, y, 30);
  disc(c, PAPER, x, y - 1, 29);
  disc(c, PALE, x, y + 1, 26);
  disc(c, NIGHT, x, y, 24);
  disc(c, o.still ? MIST : AMBER_LOW, x, y, 23);
  disc(c, o.still ? PALE : AMBER, x, y - 2 + d, 22 - (d ? 1 : 0));
  gleam(c, o.still ? PAPER : GLEAM, x, y - 2 + d, 18);
  mark(c, PAW, o.still ? MIST : AMBER_DEEP, x - 8, y - 6 + d);
  roundKey(c, s.album, o.down === "album", PICTURE, o.tags[0]);
  roundKey(c, s.flip, o.down === "flip", FLIP, o.tags[1]);
  lampKey(c, o.lit, o.down === "lamp");
  zoomKey(c, o.zoom, o.down === "zoom");
  catSits(c, 120, 37, o.mood, true);
}

/** the screen as a lamp: all of it but the picture, which is still aimed by */
export function screenLight(c: Ctx, l: Layout, room: Room) {
  const { x, y, w, h } = aimSpots(l).window;
  const [left, top] = [l.ox + x, l.oy + y];
  c.globalAlpha = 0.94;
  R(c, "#ffffff", 0, 0, room.w, top);
  R(c, "#ffffff", 0, top + h, room.w, room.h - top - h);
  R(c, "#ffffff", 0, top, left, h);
  R(c, "#ffffff", left + w, top, room.w - left - w, h);
  c.globalAlpha = 1;
}

/* ── 2 · out it comes ── */
const CARD_H = 126;
/** just taken, not printed yet: the frame picks the part */
export function fitLive(c: Ctx, l: Layout, o: Way & { picture: CanvasImageSource; mood: Mood; down: string | null; lit: boolean; zoom: number }) {
  const s = fitSpots(l);
  lampKey(c, o.lit, false);
  zoomKey(c, o.zoom, o.down === "zoom");
  c.drawImage(o.picture, s.window.x, s.window.y);
  frame(c, s.window.x, s.window.y + o.band);
  arrows(c, l, s.window.x, s.window.y + o.band, o);
  twoKeys(c, s, o.down);
  catSits(c, 120, 37, o.mood, true);
}

export function shotLive(
  c: Ctx,
  l: Layout,
  o: { photo: CanvasImageSource; dark: number; out: number; you: string[]; mood: Mood; down: string | null; twinkle: boolean; heart: number | null },
) {
  const up = headroom(l.less);
  const lens = l.less - up; // what the front of the camera gives up
  const slot = 195 - up;
  const top = slot - Math.round(CARD_H * o.out);
  c.save();
  c.beginPath();
  c.rect(-400, -400, 1200, 400 + slot);
  c.clip();
  box(c, INK[2], 17, top + 3, 171, CARD_H, 2);
  box(c, NIGHT, 13, top, 171, CARD_H + 2, 2);
  box(c, PAPER, 14, top + 1, 169, CARD_H, 2);
  R(c, PALE, 181, top + 5, 2, 116);
  R(c, PALE, 15, top + CARD_H - 2, 168, 3);
  R(c, MIST, 19, top + 6, 158, 1);
  R(c, INK[1], 19, top + 7, 158, 86);
  c.drawImage(o.photo, 20, top + 8);
  if (o.dark > 0) {
    c.globalAlpha = o.dark;
    R(c, INK[1], 20, top + 8, DOTS_W, DOTS_H);
    c.globalAlpha = 1;
  }
  if (o.heart !== null) mark(c, HEART, AMBER, Math.round(o.heart), top + 103);
  rows(c, o.you, AMBER_INK, 30, top + 2 - o.you.length * 2);
  catSits(c, 63, top, o.mood, false);
  c.restore();
  if (o.out >= 1) {
    const [a, b] = o.twinkle ? [3, 2] : [2, 3];
    for (const [x, y, r] of [[177, 56, a], [189, 80, b], [7, 86, b], [8, 174, a], [190, 166, b]] as const) {
      plus(c, AMBER, x, y - up, r);
      R(c, GLEAM, x, y - up, 1, 1);
    }
  }
  const y = slot + 4;
  shell(c, y, 156 - lens, y + 17, 84 - lens);
  box(c, NIGHT, 10, y - 5, 177, 9, 2);
  box(c, MIST, 11, y - 4, 175, 7, 2);
  R(c, NIGHT, 15, y - 3, 167, 3);
  R(c, PAPER, 15, y + 1, 167, 1);
  if (o.out > 0) {
    R(c, PAPER, 14, y - 5, 169, 2);
    R(c, PALE, 14, y - 6, 169, 1);
  }
  // the lens fills the leather, whatever is left of it
  const r = 38 - Math.ceil(lens / 2);
  const cy = y + 17 + Math.round((84 - lens) / 2) + 2;
  const q = (n: number) => Math.max(1, Math.round((n * r) / 38));
  disc(c, NIGHT, 98, cy, r);
  disc(c, MIST, 98, cy - 1, q(37));
  disc(c, PAPER, 98, cy - 3, q(36));
  disc(c, PALE, 98, cy - 1, q(33));
  disc(c, NIGHT, 98, cy - 1, q(29));
  disc(c, DARK, 98, cy - 1, q(27));
  disc(c, SLATE, 98, cy + 1, q(22));
  disc(c, INK[2], 98, cy - 1, q(21));
  disc(c, DARK, 98, cy + 1, q(15));
  disc(c, NIGHT, 98, cy - 1, q(14));
  gleam(c, MIST, 98, cy - 2, q(24));
  disc(c, PAPER, 98 - q(9), cy - q(10), q(5));
  R(c, PALE, 98 + q(8), cy + q(7), 3, 3);
  R(c, MIST, 98 + q(12), cy + q(3), 2, 2);
  flashLamp(c, 18, y + 24);
  disc(c, NIGHT, 166, y + 34, 8);
  disc(c, MIST, 166, y + 33, 7);
  disc(c, AMBER_LOW, 166, y + 33, 5);
  disc(c, AMBER, 166, y + 32, 5);
  R(c, GLEAM, 163, y + 29, 2, 2);
  mark(c, NAME, PAPER, 156, y + 87 - lens);
  twoKeys(c, shotSpots(l), o.down);
}
/** engraved, so drawn: T A T A */
const NAME = ["#####..###..#####..###.", "..#...#...#...#...#...#", "..#...#####...#...#####", "..#...#...#...#...#...#", "..#...#...#...#...#...#"];

function twoKeys(c: Ctx, s: ReturnType<typeof pair>, down: string | null) {
  key(c, s.yes, down === "yes", true);
  key(c, s.no, down === "no");
}

/* ── 3 · from the album ── */
function albumPage(c: Ctx, { less }: Layout) {
  box(c, NIGHT, 5, 30, 187, 326 - less, 6);
  box(c, SLATE, 6, 31, 185, 323 - less, 6);
  R(c, STEEL, 12, 31, 173, 1);
  R(c, DARK, 12, 352 - less, 173, 2);
  box(c, NIGHT, 10, 36, 179, 314 - less);
  box(c, MIST, 11, 37, 177, 312 - less);
  box(c, PALE, 11, 37, 176, 309 - less);
  R(c, MIST, 15, 343 - less, 168, 1);
  box(c, PAPER, 11, 37, 175, 304 - less);
  for (let y = 47; y < 336 - less; y += 8) for (let i = 0; i < 21; i += 1) R(c, PALE, 18 + i * 8, y, 1, 1);
  for (let i = 0; i < 11; i += 1) {
    const x = 18 + i * 16;
    box(c, NIGHT, x - 1, 39, 6, 6, 2);
    box(c, NIGHT, x, 24, 4, 19, 1);
    R(c, PALE, x + 1, 25, 2, 16);
    R(c, PAPER, x + 1, 25, 1, 12);
    R(c, MIST, x + 1, 39, 2, 2);
  }
}

export function albumStill(c: Ctx, l: Layout) {
  const { less } = l;
  albumPage(c, l);
  R(c, MIST, 18, 52, 164, TALL + 4 - less);
  R(c, NIGHT, 16, 50, 164, TALL + 4 - less);
  R(c, PAPER, 17, 51, 162, TALL + 2 - less);
  R(c, NIGHT, 20, 52, DOTS_W, TALL - less);
  R(c, PAPER, 34, 278 - less, 129, 12);
}

export function albumLive(
  c: Ctx,
  l: Layout,
  o: Way & { picture: CanvasImageSource; mood: Mood; down: string | null },
) {
  const s = albumSpots(l);
  const { x, y } = s.window;
  c.drawImage(o.picture, x, y);
  // the corners lie on the photo; the frame lies on them
  const low = 266 - l.less;
  corners(c, 13, 47, 184, low, 22);
  const top = y + o.band;
  frame(c, x, top);
  arrows(c, l, x, top, o);
  catHangs(c, 124, top, o.mood);
  twoKeys(c, s, o.down);
}

/* ── 4 · the page a day's photo is kept on ── */
const EDGE = 4;
const FOOT = 17;
/** the photo on a card, held to the page; `whole` is a page with no keys
 *  under it */
export function keptSpots(l: Layout, tallYou: number, whole: boolean) {
  const bottom = (whole ? 334 : 272) - l.less;
  const room = bottom - 48;
  // the very dots the diary shows, one for one: scaled, they would smear
  const [w, h] = [DOTS_W, DOTS_H];
  const card = { w: w + 2 * EDGE, h: h + EDGE + FOOT };
  const spare = room - card.h;
  // whoever has the headroom for it sits on top
  const up = card.w > 90 && spare >= tallYou ? tallYou : CAT_UP;
  const x = 98 - Math.floor(card.w / 2);
  const y = 48 + up + Math.max(0, Math.floor((spare - up) / 2));
  return {
    both: up > CAT_UP,
    card: { x, y, ...card },
    photo: { x: x + EDGE, y: y + EDGE, w, h },
    date: { x, y: y + EDGE + h + 4, w: card.w, h: 9 },
    say: { x: 14, y: 274 - l.less, w: 169, h: 24 },
    ...pair(304 - l.less),
    /** a past day has one key: a photo can go, but no other can come */
    off: { x: 52, y: 304 - l.less, w: 93, h: 25 },
  };
}
const keptCat = (s: { both: boolean; card: Spot }) => (s.both ? s.card.x + 60 : s.card.x + Math.floor(s.card.w / 2) - 13);
/** the cat's height, sitting */
const CAT_UP = 26;

export function keptStill(c: Ctx, l: Layout, s: ReturnType<typeof keptSpots>) {
  albumPage(c, l);
  const { x, y, w, h } = s.card;
  R(c, MIST, x + 2, y + 2, w, h);
  box(c, NIGHT, x - 1, y - 1, w + 2, h + 2, 1);
  R(c, "#ffffff", x, y, w, h);
  R(c, PALE, x, y + h - 2, w, 2);
  R(c, INK[1], s.photo.x - 1, s.photo.y - 1, s.photo.w + 2, s.photo.h + 2);
  corners(c, x - 3, y - 3, x + w + 3, y + h + 3, 16);
}

export function keptLive(
  c: Ctx,
  s: ReturnType<typeof keptSpots>,
  o: { you: string[]; mood: Mood; down: string | null; keys: 0 | 1 | 2; heart: number | null },
) {
  const { x, y } = s.card;
  if (s.both) rows(c, o.you, AMBER_INK, x + 26, y + 1 - o.you.length * 2);
  catSits(c, keptCat(s), y - 1, o.mood, false);
  if (o.heart !== null) mark(c, HEART, AMBER, Math.round(98 + o.heart), s.date.y + 2);
  if (o.keys === 2) twoKeys(c, s, o.down);
  if (o.keys === 1) key(c, s.off, o.down === "off");
}

/* ── 5 · the notebook ── */
/** how far the drawing reaches past the pages, in dots */
export const BOOK = { side: 6, top: 24, bottom: 17 };
/** the first tab only holds a "+": what it does not need, the dates do */
export const TAB = { x: 5, plus: 14, w: 19, gap: 2, h: 15 };
const tabAt = (i: number) =>
  i ? { x: TAB.x + TAB.plus + TAB.gap + (i - 1) * (TAB.w + TAB.gap), w: TAB.w } : { x: TAB.x, w: TAB.plus };
/** its way out is the camera's, a little lower */
export const bookCat = (w: number): Spot => ({ ...catSpot(w - 60, LID + 1), h: 28 });
export const bookClose = (w: number): Spot => ({ x: w - 21, y: -3, w: 20, h: 20 });
const LID = 6; // where the cover begins; the tabs stand out above it

export function bookStill(c: Ctx, w: number, h: number, tabs: number, current: number) {
  // the cover: leather all round, metal on the corners it is dropped on
  const y = LID;
  const tall = h - LID + 5;
  box(c, NIGHT, -6, y + 2, w + 12, tall, 6);
  box(c, NIGHT, -6, y, w + 12, tall, 6);
  box(c, SLATE, -5, y + 1, w + 10, tall - 2, 6);
  for (let j = y + 3; j < y + tall - 3; j += 3)
    for (let i = j % 2 ? -3 : -1; i < w + 3; i += 4) {
      R(c, DARK, i, j, 1, 1);
      R(c, STEEL, i, j - 1, 1, 1);
    }
  R(c, STEEL, 1, y + 1, w - 2, 1);
  R(c, DARK, 1, y + tall - 3, w - 2, 2);
  for (const right of [false, true])
    for (let i = 0; i < 12; i += 1) {
      const row = y + tall - 2 - i;
      const cut = CORNERS[6][i] ?? 0;
      const n = 13 - i - cut;
      if (n <= 0) continue;
      const from = right ? w + 5 - cut - n : -5 + cut;
      R(c, i < 2 ? STEEL : MIST, from, row, n, 1);
      R(c, i < 2 ? MIST : PALE, right ? from + n - 2 : from, row, Math.min(2, n), 1);
      R(c, NIGHT, right ? from - 1 : from + n, row, 1, 1);
    }
  // the ribbon hangs out from between the pages
  const rx = w - 30;
  for (let i = 0; i < 17; i += 1) {
    const cut = Math.max(0, i - 12); // the swallow tail
    for (const [ink, a, b] of [[NIGHT, -1, 9], [AMBER_LOW, 0, 8], [AMBER, 1, 6]] as const) {
      if (ink !== NIGHT && i > 15) continue;
      const half = cut ? 4 - cut : 4;
      R(c, ink, rx + a, h + i, Math.max(0, Math.min(b, half + (ink === NIGHT ? 1 : 0)) - a), 1);
      const right = Math.max(a, 8 - half - (ink === NIGHT ? 1 : 0));
      R(c, ink, rx + right, h + i, Math.max(0, b - right), 1);
    }
  }
  // the pages, a few of them showing at the foot and the fore-edge
  const top = TAB.h;
  box(c, NIGHT, -2, top - 1, w + 4, h - top + 3, 2);
  box(c, MIST, -1, top, w + 2, h - top + 1, 2);
  for (const [ink, less] of [[PAPER, 1], [MIST, 2], [PAPER, 3], [MIST, 4]] as const) box(c, ink, -1, top, w + 2 - less, h - top + 1 - less, 2);
  for (let i = 0; i < tabs; i += 1) {
    const { x, w: wide } = tabAt(i);
    const on = i === current;
    const up = on ? 0 : 2;
    box(c, NIGHT, x, up, wide, TAB.h + 4 - up, 2);
    box(c, on ? PAPER : MIST, x + 1, up + 1, wide - 2, TAB.h + 3 - up, 2);
    if (!on) box(c, PALE, x + 1, up + 1, wide - 2, TAB.h - up - 2, 2);
    if (on) R(c, AMBER, x + 2, 1, wide - 4, 2);
  }
  box(c, NIGHT, -1, top - 1, w - 2, 3, 1);
  box(c, PAPER, -1, top, w - 3, h - top - 4, 2);
  // the open one is the same sheet as the page
  if (current >= 0 && current < tabs) R(c, PAPER, tabAt(current).x + 1, top - 2, tabAt(current).w - 2, 4);
  // somebody walked over the last page
  for (const [px, py] of [[w - 28, h - 22], [w - 44, h - 15]] as const) if (h > 190) mark(c, PRINT, PALE, px, py);
}
const PRINT = ["...##..##..", "...##..##..", "##.......##", "##..###..##", "...#####...", "..#######..", "..#######..", "...##.##..."];

export function bookLive(c: Ctx, w: number, mood: Mood | null, down: boolean) {
  if (mood) catSits(c, w - 60, LID + 1, mood, true);
  closeKey(c, bookClose(w), down);
}
