/**
 * The camera's flash. The lens on the back has a lamp beside it; the one on
 * the front has none, so there the screen itself lights up. It is on only for
 * the moment of the shot, and the cat is the one who explains it.
 */

/** something worth saying once, for a few seconds */
export type Note = "first" | "off" | null;

export type FlashNow = {
  front: boolean;
  /** whether the lens on the back has a lamp to light */
  lamp: boolean;
  lit: boolean;
  /** the shutter is down and the light is up */
  firing: boolean;
  dark: boolean;
  note: Note;
};

export const FLASH_LINES = [
  "cam.flash",
  "cam.flash.first",
  "cam.flash.dark",
  "cam.flash.on",
  "cam.flash.on.front",
  "cam.flash.off",
  "cam.flash.hold",
  "cam.flash.hold.front",
  "cam.flash.none",
] as const;
export type FlashLine = (typeof FLASH_LINES)[number];

/** what the cat has to say about it; null leaves it to its usual line */
export function flashSays({ front, lamp, lit, firing, dark, note }: FlashNow): FlashLine | null {
  if (!front && !lamp) return null; // nobody is sent to a lamp that is not there
  if (firing) return front ? "cam.flash.hold.front" : "cam.flash.hold";
  if (lit) return front ? "cam.flash.on.front" : "cam.flash.on";
  if (note === "off") return "cam.flash.off";
  if (dark) return "cam.flash.dark";
  return note === "first" ? "cam.flash.first" : null;
}

export type Dimness = { dark: boolean; since: number | null };
const DARK_UNDER = 46;
const LIGHT_OVER = 66;
const SURE_MS = 900;

/** `light` is how light the frame is on the whole, 0–255. It has to stay that
 *  way for a moment, and further to come back than it went */
export function dimness({ dark, since }: Dimness, light: number, now: number): Dimness {
  if (dark ? light <= LIGHT_OVER : light >= DARK_UNDER) return { dark, since: null };
  if (since === null) return { dark, since: now };
  return now - since < SURE_MS ? { dark, since } : { dark: !dark, since: null };
}

/** how long the light is up before the picture is taken: the lens needs that
 *  long to get used to it, or the photo comes out white */
export const LIGHT_MS = 600;

type Lamped = { torch?: boolean };
export const hasLamp = (track: MediaStreamTrack | undefined): boolean =>
  !!(track?.getCapabilities?.() as Lamped | undefined)?.torch;

/** `asked` is what the lens was opened with: constraints replace each other,
 *  and without it the picture would change its size along with the light */
export const setLamp = (track: MediaStreamTrack, asked: MediaTrackConstraints, torch: boolean): Promise<void> =>
  track.applyConstraints({ ...asked, advanced: [{ torch } as MediaTrackConstraintSet] });

const KNOWN_KEY = "tata.flash.known";
/** once the lamp has been pressed, it needs no more pointing at */
export function knowsLamp(): boolean {
  try {
    return window.localStorage.getItem(KNOWN_KEY) === "1";
  } catch {
    return true;
  }
}
export function learntLamp(): void {
  try {
    window.localStorage.setItem(KNOWN_KEY, "1");
  } catch {
    /* then it is pointed at again next time */
  }
}
