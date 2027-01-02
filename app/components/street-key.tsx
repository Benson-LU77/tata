"use client";

import { useSyncExternalStore } from "react";
import { ALL_INK } from "../lib/city/sprites/ink";
import { PixelIcon } from "./pixel-icon";

/** you from behind, a tower to either side: what you will see */
const STREET = [
  "......00000000......",
  ".....0iieeeeed00000.",
  ".....0iieeeeed088880",
  ".....0iieeeeed033330",
  ".00000ieeeeedd037330",
  "088880cccccccc033330",
  "043000iiieeedd000330",
  "0430iieeeeeeeedd0330",
  "04330000000000005330",
  "04370ddddddddcc03330",
  "04330dedddddccc03330",
  "04350iddcddcdcc03330",
  "043330dcddcdcc037330",
  "04353300cggc00433330",
  "043330iiieeeed033330",
  "04330iidieeeded03330",
  ".0000iedeeeeded0000.",
];
/** the map, and the pin in it that is you */
const MAP = [
  "........aaaa........",
  ".......agffea.......",
  ".00...agfeeeia0.....",
  "07700.afeaaeia700...",
  "094770aeeaaiia47700.",
  "0945477aeeiia2454770",
  "09454442aeia32453490",
  "09454442aaia32453390",
  "094544423aa332453390",
  "09554442333882554390",
  "09455442388332455490",
  "09453552838332454590",
  "09453342338332454490",
  "09953342338559954490",
  ".0099342355000099490",
  "...00995500....00990",
  ".....0000........00.",
];

/** a camera, for a picture of the city as it stands */
const CAMERA = [
  "......0000000.......",
  ".....099999990......",
  ".000.096666690.000..",
  "00000000000000000000",
  "09999999999999999960",
  "09ff996000000699bb60",
  "09ff9600444400699960",
  "06999604333340699960",
  "04444043999334044440",
  "04444043933334044440",
  "04444043333334044440",
  "04444043333334044440",
  "04444404333340444440",
  "06999960444406999660",
  "06666666000066666660",
  "05555555555555555550",
  "00000000000000000000",
];

const still = () => () => {};
/** a drawn pixel is a whole number of the screen's own */
const useDot = () => useSyncExternalStore(still, () => {
  const dpr = Math.min(window.devicePixelRatio || 1, 4);
  return Math.max(1, Math.round(1.4 * dpr)) / dpr;
}, () => 4 / 3);

/** one key, and it shows where it takes you: down behind your own back, or up
 *  over the map again */
export function StreetKey({ down, label, onPress }: { down: boolean; label: string; onPress: () => void }) {
  const dot = useDot();
  return (
    <button type="button" className="street-key" onClick={onPress} aria-label={label} aria-pressed={down}>
      <PixelIcon rows={down ? MAP : STREET} dot={dot} pal={ALL_INK} />
    </button>
  );
}

export function CameraKey({ label, onPress }: { label: string; onPress: () => void }) {
  const dot = useDot();
  return (
    <button type="button" className="street-key" onClick={onPress} aria-label={label}>
      <PixelIcon rows={CAMERA} dot={dot} pal={ALL_INK} />
    </button>
  );
}
