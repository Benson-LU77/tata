/**
 * Going nearer. Two fingers, or the key on top of the camera; either way it
 * is a smaller part of the same picture, so it can still be taken back after
 * the shutter has fallen. Four times is as near as it goes: beyond that the
 * page would have more dots than the lens gave it.
 */
import { chosen, DOTS_H, DOTS_W, PLAIN, WORTH, type Near } from "./photo";

export const MOST = 4;
const STOPS = [1, 2, MOST];

/** where the frame is, and how near */
export type View = { at: number; near: Near };
/** a picture's size, and how many rows of it the window shows */
export type Sight = { w: number; h: number; tall: number };

const within = (v: number) => Math.min(1, Math.max(0, v));
/** anything in between; next to one it is one, or it would never quite be */
const held = (zoom: number) => (zoom < 1.02 ? 1 : Math.min(MOST, zoom));
/** what the key says: it has room for tenths, the picture goes smoothly */
export const shown = (zoom: number): number => Math.round(zoom * 10) / 10;

/** what the key goes to next, wherever the fingers left it */
export const nextStop = (zoom: number): number => STOPS.find((s) => s > shown(zoom)) ?? STOPS[0];
/** two fingers, `apart` times as far from each other as when they came down */
export const spread = (zoom: number, apart: number): number => held(Number.isFinite(apart) ? zoom * apart : zoom);

/** nearer or further, with the middle of the frame staying what it was */
export function zoomed({ w, h, tall }: Sight, { at, near }: View, to: number): View {
  const was = chosen(w, h, tall, at, near);
  const zoom = held(to);
  const k = (was.k / near.zoom) * zoom;
  // out of the places themselves, not the whole dots they came to: those
  // would add up to a drift while two fingers go to and fro
  const place = (pos: number, spare: number, dots: number, whole: number, old: number) => {
    const room = Math.floor(whole * k - dots);
    return room < WORTH ? old : within((((pos * spare + dots / 2) / was.k) * k - dots / 2) / room);
  };
  const x = place(was.posX, was.spareX, DOTS_W, w, was.sideways ? at : 0.5);
  const y = place(was.posY, was.spareY, DOTS_H, h, was.sideways ? 0.5 : at);
  const next = { at: was.sideways ? x : y, near: { zoom, across: was.sideways ? y : x, hold: null } };
  // from here on the picture slides, and the frame stays where it is
  const { slides } = chosen(w, h, tall, next.at, next.near);
  return slides ? { ...next, near: { ...next.near, hold: near.hold ?? within(was.band / Math.max(1, tall - DOTS_H)) } } : next;
}

/** a finger gone `dx`, `dy` dots since it came down on `from`. Whatever is
 *  seen to move moves with the finger, be it the frame or the picture */
export function moved({ w, h, tall }: Sight, from: View, dx: number, dy: number): View {
  const { at, near } = from;
  const p = chosen(w, h, tall, at, near);
  const x = p.spareX >= WORTH ? within(p.posX - dx / p.spareX) : p.posX;
  const y = p.spareY >= WORTH && p.travelY ? within(p.slides ? p.posY - dy / p.spareY : p.posY + dy / p.travelY) : p.posY;
  if (near.zoom === 1) return p.axis ? { at: p.sideways ? x : y, near } : from;
  return { at: p.sideways ? x : y, near: { ...near, across: p.sideways ? y : x } };
}

export const START: View = { at: 0.42, near: PLAIN };
