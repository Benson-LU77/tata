"use client";

/**
 * Tata's own camera. The frame has the shape of the photo on the page, so
 * what is seen in it is what goes down: nothing is cut off afterwards. A
 * picture from the album goes through the same frame, and there you say
 * which part of it stays.
 *
 * The drawing is camera-art.ts; the buttons are real ones lying on top of it.
 */

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { createPortal } from "react-dom";
import { covered } from "../lib/city/covered";
import { closeEyes, composeYou, type YouLook } from "../lib/city/sprites/compose";
import { logDebug } from "../lib/debuglog";
import { calm, lineWidth, over, useDotRoom } from "./dot-room";
import { PetKey, usePurr, type PetAtHand } from "./pet-key";
import {
  aimLive,
  aimSpots,
  aimStill,
  albumLive,
  albumSpots,
  albumStill,
  bubble,
  catSpots,
  CLOSE,
  closeKey,
  fitLive,
  fitSpots,
  layOut,
  screenLight,
  shotLive,
  shotSpots,
  snow,
  type Mood,
  type Spot,
} from "../lib/notes/camera-art";
import { dimness, flashSays, hasLamp, knowsLamp, learntLamp, LIGHT_MS, setLamp, type Dimness, type Note } from "../lib/notes/flash";
import { chosen, clip, decode, DOTS_H, DOTS_W, dotMap, greysOf, depths, greyDots, inked, lightAt, lighter, PLAIN, remembered, sampled, sheet, toneOf, type Greys, type Tone } from "../lib/notes/photo";
import { moved, nextStop, shown, spread, START, zoomed, type Sight, type View } from "../lib/notes/zoom";

/** a whole picture, of which the page gets a part; `near` is what is looked
 *  at when it is gone nearer to */
type Taken = { from: ImageData | HTMLImageElement; near: Greys[]; sw: number; sh: number; light: Float32Array; w: number; h: number };
type Step = { at: "aim" } | ({ at: "fit" } & Taken) | ({ at: "shot"; born: number } & Taken) | ({ at: "choose" } & Taken);

/** faces are above the middle of an upright photo, and in the middle of a wide one */
const startOf = (axis: "x" | "y" | null) => (axis === "x" ? 0.5 : 0.42);

/** what stands between us and a picture */
type Eye = "opening" | "open" | "refused" | "none";

/** what the lens is asked for */
const asked = (facing: "environment" | "user"): MediaTrackConstraints => ({
  facingMode: facing,
  width: { ideal: 1920 },
  height: { ideal: 1440 },
});
/** how long the cat stays on what it only says once */
const NOTE_MS = 5000;

const PRINT_MS = 750;
const DIM = 0.42;
/** a print comes out dark and clears in a few steps */
const CLEAR_MS = 700;

export function PageCamera({
  title,
  day,
  look,
  pet,
  onUse,
  onShot,
  onClose,
  t,
}: {
  title: string;
  /** what is written under the photo as it comes out */
  day: string;
  look: YouLook;
  pet: PetAtHand;
  /** true once the photo is on the page */
  onUse: (photo: Blob) => Promise<boolean>;
  /** the shutter has fallen, and there is a picture */
  onShot?: () => void;
  onClose: () => void;
  t: (key: string) => string;
}) {
  const { stroke, purring } = usePurr(pet);
  const { wear } = pet;
  const [step, setStep] = useState<Step>({ at: "aim" });
  const [eye, setEye] = useState<Eye>("opening");
  const [facing, setFacing] = useState<"environment" | "user">("environment");
  /** something went wrong, in the cat's words */
  const [woe, setWoe] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  /** the flash: asked for, there to be had, and up this very moment */
  const [lit, setLit] = useState(false);
  const [lamp, setHasLamp] = useState(false);
  const [firing, setFiring] = useState(false);
  const [dark, setDark] = useState(false);
  const [note, setNote] = useState<Note>(() => (knowsLamp() ? null : "first"));
  const [out, setOut] = useState(false); // the photo has come all the way out

  const selfRef = useRef<HTMLDivElement | null>(null);
  const room = useDotRoom(selfRef);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const pickRef = useRef<HTMLInputElement | null>(null);
  const sliderRef = useRef<HTMLDivElement | null>(null);
  /** the phone's own picker is up, perhaps with its own camera in it */
  const pickingRef = useRef(false);
  const downRef = useRef<string | null>(null);
  /** where the frame is and how near; what the last photo was aimed with */
  const viewRef = useRef<View>(START);
  const aimedRef = useRef<View>(START);
  const [zoom, setZoom] = useState(1);
  /** the fingers on the picture: where they came down and where they are, what
   *  they started from, and whether there have been two of them */
  const handRef = useRef({ fingers: new Map<number, { x: number; y: number; x0: number; y0: number }>(), from: START, pinched: false, since: 0 });
  const dirtyRef = useRef(true);
  const flashRef = useRef(-1e9);
  const dimRef = useRef<Dimness>({ dark: false, since: null });
  const outRef = useRef(false);
  const [axis, setAxis] = useState<"x" | "y" | null>("y");

  const scene = step.at;
  const l = useMemo(() => (room ? layOut(scene === "fit" ? "aim" : scene, room) : null), [scene, room]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation(); // the book underneath stays open
      onClose();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onClose]);

  useEffect(() => {
    covered.now = true;
    return () => {
      covered.now = false;
    };
  }, []);

  /* ── the lens. Open while aiming and while looking at what was just taken
     (one more is a tap away), shut for the album and on leaving ── */
  const watching = scene !== "choose";
  const [again, setAgain] = useState(0);
  useEffect(() => {
    if (!watching) return;
    let gone = false;
    let stream: MediaStream | null = null;
    const video = videoRef.current;
    const reopen = () => {
      if (!gone && !pickingRef.current && document.visibilityState === "visible") setAgain((n) => n + 1);
    };
    void (async () => {
      setEye("opening");
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new DOMException("no lens here", "NotFoundError");
        const got = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: asked(facing),
        });
        if (gone || !video) {
          for (const track of got.getTracks()) track.stop();
          return;
        }
        stream = got;
        // the phone takes the lens back when it wants it for something else
        got.getVideoTracks()[0]?.addEventListener("ended", reopen);
        video.srcObject = got;
        await video.play();
        if (gone) return;
        setAxis(chosen(video.videoWidth, video.videoHeight, DOTS_H, 0).axis);
        setHasLamp(hasLamp(got.getVideoTracks()[0]));
        dimRef.current = { dark: false, since: null };
        setDark(false);
        setEye("open");
      } catch (err) {
        if (gone) return;
        logDebug("camera", String(err).slice(0, 80));
        const name = err instanceof DOMException ? err.name : "";
        setEye(name === "NotAllowedError" || name === "SecurityError" ? "refused" : "none");
      }
    })();
    const back = () => {
      if (document.visibilityState !== "visible" || !stream) return;
      if (stream.getVideoTracks()[0]?.readyState === "ended") reopen();
      else void video?.play().catch(() => {});
    };
    document.addEventListener("visibilitychange", back);
    // a reset of the graphics chip leaves the lens running but showing nothing
    window.addEventListener("webglcontextrestored", reopen, true);
    const input = pickRef.current;
    const nothingPicked = () => {
      pickingRef.current = false;
      back();
    };
    input?.addEventListener("cancel", nothingPicked);
    return () => {
      gone = true;
      document.removeEventListener("visibilitychange", back);
      window.removeEventListener("webglcontextrestored", reopen, true);
      input?.removeEventListener("cancel", nothingPicked);
      for (const track of stream?.getTracks() ?? []) track.stop();
      if (video) video.srcObject = null;
    };
  }, [watching, facing, again]);

  const front = facing === "user";
  /** lit, and something there to light */
  const armed = lit && (front || lamp);
  useEffect(() => {
    if (!note || eye !== "open" || scene !== "aim") return;
    const over = window.setTimeout(() => setNote(null), NOTE_MS);
    return () => window.clearTimeout(over);
  }, [note, eye, scene]);

  /* ── the drawing ── */
  const you = useMemo(() => {
    const awake = composeYou(look).you_S_i;
    return { awake, shut: closeEyes(awake) };
  }, [look]);
  const tags = useMemo(() => [t("cam.album"), t("cam.flip")] as const, [t]);
  const says = woe ? t(woe) : t(scene === "shot" ? "cam.done" : scene === "fit" ? `cam.fit.${zoom > 1 ? "both" : (axis ?? "y")}` : eye === "refused" || eye === "none" ? "cam.instead" : (eye === "open" && flashSays({ front, lamp, lit, firing, dark, note })) || "cam.aim");
  const mirrored = front;

  useEffect(() => {
    outRef.current = out; // the bubble waits for its words, never the other way round
    dirtyRef.current = true;
  }, [out]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const c = canvas?.getContext("2d", { willReadFrequently: true });
    if (!c || !room || !l) return;
    const units = (text: string) => lineWidth(text) / room.u;
    const still = sheet(room.w, room.h);
    snow(still.ctx, room.w, room.h);
    still.ctx.translate(l.ox, l.oy);
    if (scene === "aim" || scene === "fit") aimStill(still.ctx, l);
    if (scene === "choose") albumStill(still.ctx, l);
    const backdrop = remembered(still);

    const FINE = 2;
    /** with something to spare all round, for fingers on their way outwards */
    const SPARE = 24;
    const pane = sheet((DOTS_W + 2 * SPARE) * FINE, (l.tall + 2 * SPARE) * FINE);
    /** the last look through the lens: its greys, where in the picture they
     *  begin, and how many there are to each of its own dots */
    let look: { greys: Greys; x: number; y: number; per: number; at: number; sw: number } | null = null;
    let tone: Tone | null = null;
    let seen: HTMLCanvasElement | null = null;
    const throughLens = () => {
      const video = videoRef.current;
      if (!video || video.readyState < 2 || !video.videoWidth || !video.srcObject) return seen;
      const { videoWidth: sw, videoHeight: sh } = video;
      const { band, x, y, k: dots } = chosen(sw, sh, l.tall, viewRef.current.at, viewRef.current.near);
      const now = performance.now();
      // to look through the lens takes longer than a finger may wait. While
      // two of them are at it, the last look is stretched in between
      const fresh = !look || look.sw !== sw || now - look.at >= (handRef.current.fingers.size ? 80 : 40);
      if (fresh) {
        const k = dots * FINE;
        const [px, py] = [(x + SPARE) * FINE, (y + SPARE) * FINE];
        const p = pane.ctx;
        p.setTransform(1, 0, 0, 1, 0, 0);
        p.fillStyle = "#000";
        p.fillRect(0, 0, pane.canvas.width, pane.canvas.height);
        // over the picture's own width, so that `x` means the same in a mirror
        if (mirrored) p.setTransform(-1, 0, 0, 1, 2 * px + sw * k, 0);
        p.drawImage(video, px, py, sw * k, sh * k);
        const greys = greysOf(p.getImageData(0, 0, pane.canvas.width, pane.canvas.height), look?.greys.light);
        look = { greys, x: -px / k, y: -py / k, per: k, at: now, sw };
      }
      if (!look) return seen;
      const light = sampled(look.greys, x + look.x * dots, y + look.y * dots, dots / look.per, l.tall, true);
      if (fresh || !tone) {
        const framed = light.subarray(band * DOTS_W, (band + DOTS_H) * DOTS_W);
        const own = toneOf(framed);
        if (!firing) {
          const dim = dimness(dimRef.current, framed.reduce((sum, v) => sum + v, 0) / framed.length, now);
          if (dim.dark !== dimRef.current.dark) setDark(dim.dark);
          dimRef.current = dim;
        }
        // the light is followed, not jumped to: a flicker would run through every dot
        tone = tone
          ? { lo: tone.lo + (own.lo - tone.lo) * 0.25, span: tone.span + (own.span - tone.span) * 0.25 }
          : own;
      }
      seen = inked(greyDots(light, DOTS_W, tone), DOTS_W, (row) => (row >= band && row < band + DOTS_H ? 1 : DIM)).canvas;
      return seen;
    };
    /** which ways the frame can go from here */
    const way = ({ axis, sideways, posX, posY, band }: ReturnType<typeof chosen>) =>
      viewRef.current.near.zoom > 1
        ? { axis: "y" as const, at: posY, side: posX, band }
        : { axis, at: sideways ? posX : posY, side: null, band };
    const lensWay = () => {
      const video = videoRef.current;
      const p = video?.videoWidth ? chosen(video.videoWidth, video.videoHeight, l.tall, viewRef.current.at, viewRef.current.near) : null;
      // to the sides one turns the camera; no arrows over what is being aimed at
      return p ? { ...way(p), side: null } : { axis: null, band: 0, at: 0 };
    };

    let cut: { key: string; art: () => HTMLCanvasElement } | null = null;
    /** the part that is kept; in the album with what lies around it, dimmed */
    const partOf = (s: Taken, around: boolean) => {
      const { at, near } = viewRef.current;
      const where = chosen(s.sw, s.sh, l.tall, at, near);
      const key = `${where.x},${where.y},${where.band},${near.zoom}`;
      if (cut?.key !== key) {
        // magnified, the dots it was first turned into would only get bigger
        const seen = near.zoom > 1 ? lightAt(s.near, s.sw, where.x, where.y, where.k, l.tall) : null;
        const part = (rows: number, top: number) => {
          if (seen) return seen.subarray(top * DOTS_W, (top + rows) * DOTS_W);
          const light = new Float32Array(DOTS_W * rows);
          for (let y = 0; y < rows; y += 1) {
            const sy = top + y - where.y;
            if (sy < 0 || sy >= s.h) continue;
            light.set(s.light.subarray(sy * s.w - where.x, sy * s.w - where.x + DOTS_W), y * DOTS_W);
          }
          return light;
        };
        const kept = part(DOTS_H, where.band);
        const mine = toneOf(kept);
        cut = {
          key,
          art: remembered(around
            ? inked(greyDots(part(l.tall, 0), DOTS_W, mine), DOTS_W, (y) => (y >= where.band && y < where.band + DOTS_H ? 1 : DIM))
            : inked(greyDots(kept, DOTS_W, mine), DOTS_W)),
        };
      }
      return { ...way(where), art: cut.art() };
    };

    const quiet = calm();
    let last = 0;
    let raf = 0;
    let told = false;
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      if (!dirtyRef.current && now - last < 45) return;
      dirtyRef.current = false;
      last = now;
      const beat = now % 4300;
      const since = now - flashRef.current;
      // nobody keeps their eyes open in a flash
      const heart = purring(now);
      const mood: Mood = { shut: heart || (!quiet && (beat > 4150 || since < 420)), wag: !quiet && now % 2600 > 1900, wear, heart };
      const down = downRef.current;
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.drawImage(backdrop(), 0, 0);
      c.translate(l.ox, l.oy);
      const speech = Math.ceil(units(says)) + 20;
      const zoom = shown(viewRef.current.near.zoom);
      const bob = !quiet && now % 1000 > 500 ? 1 : 0;
      if (step.at === "aim") {
        aimLive(c, l, { picture: throughLens(), ...lensWay(), bob, mood, down, tags: [units(tags[0]), units(tags[1])], still: eye !== "open", lit: armed, zoom });
        bubble(c, 114 - speech, 0, speech, "right");
      } else if (step.at === "fit") {
        const { art, ...p } = partOf(step, true);
        fitLive(c, l, { picture: art, ...p, bob, mood, down, lit: armed, zoom });
        bubble(c, 114 - speech, 0, speech, "right");
      } else if (step.at === "shot") {
        // it comes out in small pushes, like something with a motor in it
        const part = quiet ? 1 : Math.min(1, Math.max(0, Math.floor(((now - step.born) / PRINT_MS) * 18)) / 18);
        shotLive(c, l, {
          photo: partOf(step, false).art,
          dark: quiet ? 0 : Math.max(0, Math.ceil((1 - (now - step.born - PRINT_MS) / CLEAR_MS) * 5)) / 6,
          out: part,
          you: !quiet && beat > 1900 && beat < 2040 ? you.shut : you.awake,
          mood,
          down,
          twinkle: !quiet && now % 900 > 450,
          heart: outRef.current ? 94 + units(day) / 2 + 5 : null,
        });
        if (part >= 1) {
          if (outRef.current) bubble(c, 101, shotSpots(l).said, speech, "left");
          else if (!told) setOut((told = true));
        }
      } else {
        const { art, ...p } = partOf(step, true);
        albumLive(c, l, { picture: art, ...p, mood, down, bob });
      }
      closeKey(c, CLOSE, down === "close");
      if (firing && mirrored) {
        c.setTransform(1, 0, 0, 1, 0, 0);
        screenLight(c, l, room);
      }
      if (!quiet && since < 180) {
        c.setTransform(1, 0, 0, 1, 0, 0);
        c.globalAlpha = since < 60 ? 0.9 : since < 120 ? 0.55 : 0.2;
        c.fillStyle = "#f2f3f5";
        c.fillRect(0, 0, room.w, room.h);
        c.globalAlpha = 1;
      }
    };
    dirtyRef.current = true;
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [scene, step, room, l, you, says, tags, day, mirrored, eye, axis, wear, purring, armed, firing]);

  const lookAt = (view: View) => {
    viewRef.current = view;
    dirtyRef.current = true;
    setZoom(shown(view.near.zoom));
    sliderRef.current?.setAttribute("aria-valuenow", String(Math.round(view.at * 100)));
  };

  /* ── what the buttons do ── */
  const workingRef = useRef(false);
  /** one thing at a time, however fast the finger */
  const alone = useCallback(async (work: () => Promise<void>, ifNot: string) => {
    if (workingRef.current) return;
    workingRef.current = true;
    setBusy(true);
    setWoe(null);
    try {
      await work();
    } catch (err) {
      logDebug("camera", String(err).slice(0, 80));
      setWoe(ifNot);
    } finally {
      workingRef.current = false;
      setBusy(false);
    }
  }, []);

  /** the keys come up right where the shutter was: a finger that tapped it
   *  twice has not answered them yet */
  const settled = () => performance.now() - flashRef.current > 400;
  const print = (taken: Taken) => {
    setOut(false);
    setStep({ ...taken, at: "shot", born: performance.now() });
  };

  /** the light up, for as long as `work` takes */
  const inTheLight = async (work: () => void) => {
    const stream = videoRef.current?.srcObject;
    const track = !front && stream instanceof MediaStream ? stream.getVideoTracks()[0] : null;
    setFiring(true);
    try {
      // a lamp that fails is no reason to miss the picture
      if (track) await setLamp(track, asked(facing), true).catch((err) => logDebug("camera", `lamp: ${String(err).slice(0, 60)}`));
      await new Promise((done) => window.setTimeout(done, LIGHT_MS));
      work();
    } finally {
      setFiring(false);
      if (track) void setLamp(track, asked(facing), false).catch(() => {});
    }
  };

  const switchFlash = () => {
    learntLamp();
    if (!front && !lamp) {
      setNote(null);
      setWoe("cam.flash.none");
      return;
    }
    setWoe(null);
    setNote(lit ? "off" : null);
    setLit(!lit);
  };

  const shoot = () => alone(() => (armed ? inTheLight(take) : Promise.resolve().then(take)), "cam.bad.shot");
  const take = () => {
    const video = videoRef.current;
    if (!video || !l || eye !== "open" || !video.videoWidth) throw new Error("nothing to see yet");
    const { videoWidth: sw, videoHeight: sh } = video;
    // all of it, so that the frame can still be moved afterwards
    const { canvas, ctx } = sheet(sw, sh);
    // as it was seen: the front lens shows a mirror, so a mirror is kept
    if (mirrored) ctx.setTransform(-1, 0, 0, 1, sw, 0);
    ctx.drawImage(video, 0, 0, sw, sh);
    // from here on it is only numbers: nothing can empty it before it is saved
    const all = ctx.getImageData(0, 0, sw, sh);
    const taken: Taken = { from: all, near: depths(all), sw, sh, ...dotMap(canvas, sw, sh) };
    canvas.width = 0;
    // not one dot differs from the next: that is no picture, however dark the room
    if (taken.light.every((v) => v === taken.light[0])) throw new Error("the lens showed nothing");
    flashRef.current = performance.now();
    aimedRef.current = viewRef.current;
    onShot?.();
    // it waits to be framed; one that fits as it is goes straight to print
    if (chosen(sw, sh, l.tall, 0, viewRef.current.near).axis) setStep({ at: "fit", ...taken });
    else print(taken);
  };

  const open = (file: File) =>
    alone(async () => {
      const img = await decode(file);
      const { naturalWidth: sw, naturalHeight: sh } = img;
      const way = chosen(sw, sh, DOTS_H, 0).axis;
      const map = dotMap(img, sw, sh);
      lookAt({ at: startOf(way), near: PLAIN });
      setAxis(way);
      setStep({ at: "choose", from: img, near: depths(lighter(img)), sw, sh, ...map });
    }, "cam.bad.open");

  const use = () =>
    alone(async () => {
      if (!l || step.at === "aim" || (step.at === "shot" && !out)) return;
      const blob = await clip(step.from, chosen(step.sw, step.sh, l.tall, viewRef.current.at, viewRef.current.near).crop);
      if (!(await onUse(blob))) throw new Error("did not land");
      onClose();
    }, "cam.bad.save");

  const retake = () => {
    setWoe(null);
    // moved about in the photo, it would be off to one side of the next one
    if (Math.max(viewRef.current.near.zoom, aimedRef.current.near.zoom) > 1) lookAt(aimedRef.current);
    setStep({ at: "aim" });
  };

  /* ── moving the frame, and going nearer ── */
  const toAlbum = () => {
    pickingRef.current = true;
    pickRef.current?.click();
  };
  const sight = (): Sight | null => {
    if (!l) return null;
    const video = videoRef.current;
    const [w, h] = step.at === "aim" ? [video?.videoWidth, video?.videoHeight] : [step.sw, step.sh];
    return w && h ? { w, h, tall: l.tall } : null;
  };
  const goNearer = (to: number) => {
    const s = sight();
    if (!s || busy) return;
    lookAt(zoomed(s, viewRef.current, to));
    settle(); // a finger that is still down goes on from here
  };
  /** whichever finger comes, the others go on from where they are */
  const settle = () => {
    const hand = handRef.current;
    hand.from = viewRef.current;
    for (const f of hand.fingers.values()) [f.x0, f.y0] = [f.x, f.y];
  };
  useEffect(() => handRef.current.fingers.clear(), [scene]);
  const lift = (e: PointerEvent<HTMLDivElement>) => {
    const hand = handRef.current;
    if (hand.fingers.delete(e.pointerId) && !hand.fingers.size) hand.pinched = false;
  };
  const onDrag = {
    onPointerDown: (e: PointerEvent<HTMLDivElement>) => {
      const hand = handRef.current;
      const { fingers } = hand;
      if (busy || fingers.size > 1) return; // a third finger does not count
      if (!fingers.size) {
        hand.pinched = false;
        hand.since = e.timeStamp;
      } else {
        // two fingers never land at once: what the first did alone was no drag
        if (!hand.pinched && e.timeStamp - hand.since < 300) lookAt(hand.from);
        hand.pinched = true;
      }
      fingers.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY });
      e.currentTarget.setPointerCapture(e.pointerId);
      settle();
    },
    onPointerMove: (e: PointerEvent<HTMLDivElement>) => {
      const { fingers, from, pinched } = handRef.current;
      const f = fingers.get(e.pointerId);
      const s = sight();
      if (!f || !s || !room || busy) return;
      [f.x, f.y] = [e.clientX, e.clientY];
      const [a, b] = fingers.values();
      // nor do they leave at once: the one that stays behind drags nothing away
      if (!b) return pinched ? undefined : lookAt(moved(s, from, (a.x - a.x0) / room.u, (a.y - a.y0) / room.u));
      // two that came down almost on one spot would fling it
      const apart = Math.hypot(a.x - b.x, a.y - b.y) / Math.max(40, Math.hypot(a.x0 - b.x0, a.y0 - b.y0));
      lookAt(zoomed(s, from, spread(from.near.zoom, apart)));
    },
    onPointerUp: lift,
    onPointerCancel: lift,
    onLostPointerCapture: lift,
  };

  /* ── laying the buttons over their drawings ── */
  const place = (s: Spot): CSSProperties =>
    room && l ? over(room, l, s) : {};
  const press = (name: string | null) => {
    downRef.current = name;
    dirtyRef.current = true;
  };
  const speech = room ? Math.ceil(lineWidth(says) / room.u) + 20 : 0;
  const pairAt = l && (scene === "choose" ? albumSpots : scene === "shot" ? shotSpots : fitSpots)(l);
  const pane = l && (scene === "choose" ? albumSpots : aimSpots)(l).window;
  const movable = scene === "choose" || scene === "fit" || (scene === "aim" && eye === "open");

  return createPortal(
    <div
      ref={selfRef}
      tabIndex={-1}
      className={"camera" + (firing && front ? " alight" : "")}
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => e.stopPropagation()} // the book underneath must not hear this and shut
      onPointerDown={(e) => press((e.target as Element).closest<HTMLButtonElement>("button:not(:disabled)")?.dataset.key ?? null)}
      onPointerUp={() => press(null)}
      onPointerCancel={() => press(null)}
    >
      <video ref={videoRef} playsInline muted aria-hidden="true" />
      {room && (
        <canvas ref={canvasRef} width={room.w} height={room.h} style={{ width: room.w * room.u, height: room.h * room.u }} aria-hidden="true" />
      )}
      {room && l && pane && (
        <>
          <button type="button" style={place(CLOSE)} onClick={onClose} aria-label={t("common.close")} data-key="close" />
          {/* not while it holds the frame: that is where the finger drags */}
          {(scene !== "choose" && (scene !== "shot" || out)) && (
            <PetKey name={pet.name} style={place(scene === "shot" ? catSpots.shot(l) : catSpots.aim)} onStroke={stroke} />
          )}
          {movable && (
            <div
              ref={sliderRef}
              className="cam-drag"
              style={place(pane)}
              role="slider"
              tabIndex={0}
              aria-label={t("cam.part")}
              aria-orientation={axis === "x" ? "horizontal" : "vertical"}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={42}
              onKeyDown={(e) => {
                if ("+=-".includes(e.key)) {
                  e.preventDefault();
                  goNearer(viewRef.current.near.zoom + (e.key === "-" ? -0.5 : 0.5));
                  return;
                }
                const by = { ArrowUp: -1, ArrowLeft: -1, ArrowDown: 1, ArrowRight: 1 }[e.key];
                if (!by) return;
                e.preventDefault();
                const { at, near } = viewRef.current;
                if (near.zoom > 1 && (e.key === "ArrowLeft" || e.key === "ArrowRight") === (axis !== "x"))
                  lookAt({ at, near: { ...near, across: Math.min(1, Math.max(0, near.across + by * 0.05)) } });
                else lookAt({ at: Math.min(1, Math.max(0, at + by * 0.05)), near });
              }}
              {...onDrag}
            />
          )}
          {(scene === "aim" || scene === "fit") && (
            <p role="status" className="cam-line" style={place({ x: 114 - speech, y: 0, w: speech, h: 19 })}>
              {says}
            </p>
          )}
          {(scene === "aim" || scene === "fit") && (
            <button type="button" style={place(aimSpots(l).zoom)} disabled={busy || (scene === "aim" && eye !== "open")} onClick={() => goNearer(nextStop(viewRef.current.near.zoom))} aria-label={`${t("cam.zoom")} ${zoom}x`} data-key="zoom" />
          )}
          {scene === "aim" && (
            <>
              {eye !== "open" && (
                <p className="cam-dark" style={place(pane)}>
                  {t(eye === "opening" ? "cam.opening" : eye === "refused" ? "cam.refused" : "cam.none")}
                </p>
              )}
              <button type="button" className="cam-shutter" style={place(aimSpots(l).shutter)} disabled={busy || eye !== "open"} onClick={() => void shoot()} aria-label={t("cam.shoot")} data-key="shutter" />
              <button type="button" style={place(aimSpots(l).lamp)} disabled={busy || eye !== "open"} onClick={switchFlash} aria-label={t("cam.flash")} aria-pressed={armed} data-key="lamp" />
              <button type="button" className="cam-tag" style={place(aimSpots(l).album)} disabled={busy} onClick={toAlbum} data-key="album">
                <span style={{ top: 31 * room.u, height: 11 * room.u }}>{tags[0]}</span>
              </button>
              <button
                type="button"
                className="cam-tag"
                style={place(aimSpots(l).flip)}
                disabled={busy || eye === "opening"}
                onClick={() => {
                  setWoe(null);
                  if (zoom > 1) lookAt(START); // another lens begins anew
                  setFacing((f) => (f === "user" ? "environment" : "user"));
                }}
                data-key="flip"
              >
                <span style={{ top: 31 * room.u, height: 11 * room.u }}>{tags[1]}</span>
              </button>
            </>
          )}
          {scene === "shot" && out && (
            <>
              <p role="status" className="cam-line" style={place({ x: 101, y: shotSpots(l).said, w: speech, h: 19 })}>
                {says}
              </p>
              <p className="cam-line cam-day" style={place(shotSpots(l).date)}>
                {day}
              </p>
            </>
          )}
          {scene === "choose" && (
            <p role="status" className="cam-line" style={place(albumSpots(l).say)}>
              {woe ? t(woe) : zoom > 1 ? `${t("cam.drag.both")} ${zoom}x` : t(axis === "y" ? "cam.drag.y" : axis === "x" ? "cam.drag.x" : "cam.drag.none")}
            </p>
          )}
          {scene !== "aim" && pairAt && (
            <>
              <button type="button" className="cam-key" style={place(pairAt.yes)} disabled={busy} onClick={step.at === "fit" ? () => settled() && print(step) : () => void use()} data-key="yes">
                {t(busy ? "photo.busy" : scene === "shot" ? "cam.use" : scene === "fit" ? "cam.print" : "cam.use.part")}
              </button>
              <button
                type="button"
                className="cam-key"
                style={place(pairAt.no)}
                disabled={busy}
                onClick={scene === "choose" ? toAlbum : () => settled() && retake()}
                data-key="no"
              >
                {t(scene === "choose" ? "photo.replace" : "cam.again")}
              </button>
            </>
          )}
        </>
      )}
      <input
        ref={pickRef}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          const picked = e.target.files?.[0];
          e.target.value = ""; // the same photo may be chosen twice
          pickingRef.current = false;
          if (picked) void open(picked);
        }}
      />
    </div>,
    document.body,
  );
}
